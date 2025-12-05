

// import express from "express";
// import axios from "axios";
// import cors from "cors";
// // import fs from "fs";
// import FormData from "form-data";
// import fileUpload from "express-fileupload";
// // const express = require("express");
// // const axios = require("axios");
// // const fs = require("fs");
// // const FormData = require("form-data");
// // const fileUpload = require("express-fileupload");
// const SHOP = "qr4keeps.myshopify.com";
// const TOKEN = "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";
// const VERSION = "2025-10";
// const PORT = 3000;
// const app = express();
// app.use(cors());
// app.use(fileUpload());
// // --- GraphQL helper
// async function graphql(query, variables = {}) {
//   const res = await axios.post(
//     `https://${SHOP}/admin/api/${VERSION}/graphql.json`,
//     { query, variables },
//     {
//       headers: {
//         "X-Shopify-Access-Token": TOKEN,
//         "Content-Type": "application/json",
//       },
//     }
//   );
//   if (res.data.errors) throw new Error(JSON.stringify(res.data.errors));
//   return res.data.data;
// }
// // --- Get upload target
// async function getUploadTarget(file) {
//   const query = `
//     mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
//       stagedUploadsCreate(input: $input) {
//         stagedTargets { url resourceUrl parameters { name value } }
//         userErrors { message }
//       }
//     }`;
//   const variables = {
//     input: [
//       {
//         filename: file.name,
//         mimeType: file.mimetype,
//         fileSize: file.size.toString(),
//         resource: "FILE",
//         httpMethod: "POST",
//       },
//     ],
//   };
//   const data = await graphql(query, variables);
//   const target = data.stagedUploadsCreate.stagedTargets[0];
//   if (!target) throw new Error("Failed to get staged upload target");
//   return target;
// }
// // --- Upload to S3
// async function uploadToS3(target, file) {
//   const form = new FormData();
//   target.parameters.forEach((p) => form.append(p.name, p.value));
//   form.append("file", file.data, file.name);
//   const res = await axios.post(target.url, form, {
//     headers: form.getHeaders(),
//   });
//   if (![200, 201, 204].includes(res.status)) throw new Error("Upload failed");
//   return target.resourceUrl;
// }
// // --- Create file in Shopify
// async function createFileInShopify(resourceUrl) {
//   const query = `
//     mutation fileCreate($files: [FileCreateInput!]!) {
//       fileCreate(files: $files) {
//         files {
//           id
//           fileStatus
//           ... on GenericFile {
//             url
//             mimeType
//           }
//           ... on MediaImage {
//             image {
//               url
//             }
//           }
//           ... on Video {
//             sources {
//               url
//               mimeType
//             }
//           }
//         }
//         userErrors { field message }
//       }
//     }`;
//   const variables = {
//     files: [
//       {
//         originalSource: resourceUrl,
//         contentType: "FILE",
//         alt: "Uploaded file",
//       },
//     ],
//   };
//   const data = await graphql(query, variables);
//   const result = data.fileCreate;
//   if (result.userErrors?.length) throw new Error(result.userErrors[0].message);
//   const file = result.files[0];
//   // If file is not ready yet, poll for status
//   if (file.fileStatus === "PROCESSING" || !getFileUrl(file)) {
//     console.log(`File status: ${file.fileStatus}, waiting for processing...`);
//     return await pollFileStatus(file.id);
//   }
//   return getFileUrl(file);
// }
// // --- Get file URL from file object
// function getFileUrl(file) {
//   return (
//     file?.image?.url || // MediaImage
//     file?.sources?.[0]?.url || // Video
//     file?.url || // GenericFile
//     null
//   );
// }
// // --- Poll for file status
// async function pollFileStatus(fileId, maxAttempts = 10, delayMs = 1000) {
//   const query = `
//     query getFile($id: ID!) {
//       node(id: $id) {
//         ... on GenericFile {
//           id
//           url
//           fileStatus
//         }
//         ... on MediaImage {
//           id
//           image {
//             url
//           }
//           fileStatus
//         }
//         ... on Video {
//           id
//           sources {
//             url
//             mimeType
//           }
//           fileStatus
//         }
//       }
//     }`;
//   for (let attempt = 1; attempt <= maxAttempts; attempt++) {
//     console.log(`Polling attempt ${attempt}/${maxAttempts}...`);
//     // Wait before polling
//     await new Promise((resolve) => setTimeout(resolve, delayMs));
//     const data = await graphql(query, { id: fileId });
//     const file = data.node;
//     if (!file) {
//       throw new Error("File not found");
//     }
//     console.log(`File status: ${file.fileStatus}`);
//     // Check if file is ready
//     if (file.fileStatus === "READY" || file.fileStatus === "UPLOADED") {
//       const url = getFileUrl(file);
//       if (url) {
//         console.log(`File ready! URL: ${url}`);
//         return url;
//       }
//     }
//     // Check if file failed
//     if (file.fileStatus === "FAILED") {
//       throw new Error("File processing failed in Shopify");
//     }
//   }
//   // If we've exhausted attempts, return what we have
//   throw new Error(
//     "File processing timeout - file is still processing in Shopify"
//   );
// }
// // --- File validation
// function validateFile(file) {
//   const errors = [];
//   // Allowed file types
//   const allowedImageTypes = [
//     "image/jpeg",
//     "image/jpg",
//     "image/png",
//     "image/gif",
//     "image/webp",
//     "image/svg+xml",
//     "image/bmp",
//     "image/tiff",
//   ];
//   const allowedVideoTypes = [
//     "video/mp4",
//     "video/mpeg",
//     "video/quicktime",
//     "video/x-msvideo",
//     "video/x-ms-wmv",
//     "video/webm",
//     "video/3gpp",
//     "video/x-flv",
//   ];
//   const allowedTypes = [...allowedImageTypes, ...allowedVideoTypes];
//   // File size limits (in bytes)
//   const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20MB for images
//   const MAX_VIDEO_SIZE = 1024 * 1024 * 1024; // 1GB for videos
//   // Check if file type is allowed
//   if (!allowedTypes.includes(file.mimetype.toLowerCase())) {
//     errors.push({
//       field: "mimetype",
//       message: `File type '${file.mimetype}' is not allowed. Allowed types: Images (JPEG, PNG, GIF, WebP, SVG, BMP, TIFF) and Videos (MP4, MPEG, MOV, AVI, WMV, WebM, 3GP, FLV)`,
//     });
//   }
//   // Check file size based on type
//   const isImage = allowedImageTypes.includes(file.mimetype.toLowerCase());
//   const isVideo = allowedVideoTypes.includes(file.mimetype.toLowerCase());
//   if (isImage && file.size > MAX_IMAGE_SIZE) {
//     errors.push({
//       field: "size",
//       message: `Image file size (${(file.size / 1024 / 1024).toFixed(
//         2
//       )}MB) exceeds maximum allowed size of ${MAX_IMAGE_SIZE / 1024 / 1024}MB`,
//     });
//   }
//   if (isVideo && file.size > MAX_VIDEO_SIZE) {
//     errors.push({
//       field: "size",
//       message: `Video file size (${(file.size / 1024 / 1024).toFixed(
//         2
//       )}MB) exceeds maximum allowed size of ${MAX_VIDEO_SIZE / 1024 / 1024}MB`,
//     });
//   }
//   // Check if file is empty
//   if (file.size === 0) {
//     errors.push({
//       field: "size",
//       message: "File is empty (0 bytes)",
//     });
//   }
//   // Check file name
//   if (!file.name || file.name.trim() === "") {
//     errors.push({
//       field: "name",
//       message: "File name is missing",
//     });
//   }
//   // Check for potentially dangerous file extensions
//   const dangerousExtensions = [".exe", ".bat", ".cmd", ".sh", ".app"];
//   const fileExtension = file.name
//     .toLowerCase()
//     .substring(file.name.lastIndexOf("."));
//   if (dangerousExtensions.includes(fileExtension)) {
//     errors.push({
//       field: "extension",
//       message: `File extension '${fileExtension}' is not allowed for security reasons`,
//     });
//   }
//   return {
//     valid: errors.length === 0,
//     errors,
//     fileType: isImage ? "image" : isVideo ? "video" : "unknown",
//   };
// }
// // --- Route
// app.post("/upload", async (req, res) => {
//   try {
//     if (!req.files || !req.files.file) {
//       return res.status(400).json({ error: "No file provided" });
//     }
//     const file = req.files.file;
//     // Validate file
//     const validation = validateFile(file);
//     if (!validation.valid) {
//       console.log(`Validation failed for ${file.name}:`, validation.errors);
//       return res.status(400).json({
//         error: "File validation failed",
//         details: validation.errors,
//       });
//     }
//     console.log(
//       `Uploading ${file.name} (${file.mimetype}, ${
//         file.size
//       } bytes) - Type: ${validation.fileType.toUpperCase()}`
//     );
//     const target = await getUploadTarget(file);
//     const resourceUrl = await uploadToS3(target, file);
//     const fileUrl = await createFileInShopify(resourceUrl);
//     res.json({
//       success: true,
//       fileUrl,
//       fileType: validation.fileType,
//       fileName: file.name,
//       fileSize: file.size,
//     });
//   } catch (err) {
//     console.error("Error:", err.message);
//     res.status(500).json({ error: err.message });
//   }
// });
// app.listen(PORT, () =>
//   console.log(`Server running → http://localhost:${PORT}`)
// );
import express from "express";
import axios from "axios";
import cors from "cors";
import FormData from "form-data";
import fileUpload from "express-fileupload";

const SHOP = "qr4keeps.myshopify.com";
const TOKEN = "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";
const VERSION = "2024-10";
const PORT = 3000;

const app = express();
app.use(cors());
app.use(fileUpload());

// ---------------- GraphQL helper ----------------
async function graphql(query, variables = {}) {
  const res = await axios.post(
    `https://${SHOP}/admin/api/${VERSION}/graphql.json`,
    { query, variables },
    {
      headers: {
        "X-Shopify-Access-Token": TOKEN,
        "Content-Type": "application/json",
      },
    }
  );
  if (res.data.errors) throw new Error(JSON.stringify(res.data.errors));
  return res.data.data;
}

// ---------------- Choose correct Shopify resource ----------------
function getResourceType(mime) {
  return mime.startsWith("video/") ? "VIDEO" : "FILE";
}

function getContentType(mime) {
  return mime.startsWith("video/") ? "VIDEO" : "FILE";
}

// ---------------- Get upload target ----------------
async function getUploadTarget(file) {
  const resourceType = getResourceType(file.mimetype);

  const query = `
    mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets { url resourceUrl parameters { name value } }
        userErrors { message }
      }
    }
  `;

  const variables = {
    input: [
      {
        filename: file.name,
        mimeType: file.mimetype,
        fileSize: file.size.toString(),
        resource: resourceType,   // <-- CORRECT (VIDEO for videos)
        httpMethod: "POST",
      },
    ],
  };

  const data = await graphql(query, variables);

  const target = data.stagedUploadsCreate.stagedTargets[0];
  if (!target) throw new Error("Failed to get staged upload target");

  return target;
}

// ---------------- Upload to S3 ----------------
async function uploadToS3(target, file) {
  const form = new FormData();
  target.parameters.forEach((p) => form.append(p.name, p.value));
  form.append("file", file.data, file.name);

  const res = await axios.post(target.url, form, {
    headers: form.getHeaders(),
  });

  if (![200, 201, 204].includes(res.status))
    throw new Error("Upload to S3 failed");

  return target.resourceUrl;
}

// ---------------- Correct file URL extraction ----------------
function getFileUrl(file) {
  if (file?.image?.url) return file.image.url;
  if (file?.sources?.length > 0) return file.sources[0].url;
  if (file?.url) return file.url;
  return null;
}

// ---------------- Long video-safe polling (60 attempts × 3s = 180s) ----------------
async function pollFileStatus(fileId, maxAttempts = 60, delayMs = 3000) {
  const query = `
    query getFile($id: ID!) {
      node(id: $id) {
        ... on GenericFile { id url fileStatus }
        ... on MediaImage { id image { url } fileStatus }
        ... on Video { id sources { url mimeType } fileStatus }
      }
    }
  `;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`Polling ${attempt}/${maxAttempts}...`);

    await new Promise((res) => setTimeout(res, delayMs));

    const data = await graphql(query, { id: fileId });
    const file = data.node;

    if (!file) throw new Error("File not found");

    if (file.fileStatus === "READY" || file.fileStatus === "UPLOADED") {
      const url = getFileUrl(file);
      if (url) {
        console.log("File ready:", url);
        return url;
      }
    }

    if (file.fileStatus === "FAILED") {
      throw new Error("Shopify video processing failed");
    }
  }

  throw new Error("Timeout: Shopify still processing video");
}

// ---------------- Create File in Shopify ----------------
async function createFileInShopify(resourceUrl, file) {
  const contentType = getContentType(file.mimetype);

  const query = `
    mutation fileCreate($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files {
          id
          fileStatus
          ... on GenericFile { url }
          ... on MediaImage { image { url } }
          ... on Video { sources { url mimeType } }
        }
        userErrors { message }
      }
    }
  `;

  const variables = {
    files: [
      {
        originalSource: resourceUrl,
        contentType,   // <-- CORRECT CONTENT TYPE
        alt: file.name
      },
    ],
  };

  const data = await graphql(query, variables);
  const result = data.fileCreate;

  if (result.userErrors?.length)
    throw new Error(result.userErrors[0].message);

  const createdFile = result.files[0];

  if (!createdFile) throw new Error("FileCreate returned no file");

  // If URL not ready yet, poll
  const maybeUrl = getFileUrl(createdFile);
  if (maybeUrl) return maybeUrl;

  return await pollFileStatus(createdFile.id);
}

// ---------------- Upload API ----------------
app.post("/upload", async (req, res) => {
  try {
    if (!req.files || !req.files.file)
      return res.status(400).json({ error: "No file uploaded" });

    const file = req.files.file;

    console.log("Uploading:", file.name, file.mimetype, file.size);

    const target = await getUploadTarget(file);

    const resourceUrl = await uploadToS3(target, file);

    console.log("Uploaded to S3:", resourceUrl);

    const finalUrl = await createFileInShopify(resourceUrl, file);

    res.json({
      success: true,
      name: file.name,
      url: finalUrl,
      size: file.size,
      mime: file.mimetype,
    });
  } catch (err) {
    console.log("ERROR:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ---------------- Start Server ----------------
app.listen(PORT, () =>
  console.log(`Server running → http://localhost:${PORT}`)
);


