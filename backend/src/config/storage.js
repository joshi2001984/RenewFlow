const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const AppError = require("../utils/AppError");

const UPLOAD_ROOT = path.resolve(__dirname, "..", "..", "uploads");

function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function resolveSafePath(storageKey) {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(UPLOAD_ROOT, normalized);
  if (!fullPath.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new AppError("Invalid file storage key", 400);
  }
  return fullPath;
}

function isPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

async function savePdfFile({ organizationId, buffer }) {
  if (!isPdfBuffer(buffer)) {
    throw new AppError("Uploaded file is not a valid PDF document", 400);
  }

  const orgDir = path.join(UPLOAD_ROOT, String(organizationId));
  ensureDirectory(orgDir);

  const fileName = `${crypto.randomUUID()}.pdf`;
  const storageKey = path.join(String(organizationId), fileName);
  const fullPath = resolveSafePath(storageKey);

  await fs.promises.writeFile(fullPath, buffer);
  return { storageKey, size: buffer.length };
}

function getFileReadStream(storageKey) {
  const fullPath = resolveSafePath(storageKey);
  if (!fs.existsSync(fullPath)) {
    throw new AppError("Stored document file could not be found", 404);
  }
  return fs.createReadStream(fullPath);
}

async function deleteFile(storageKey) {
  const fullPath = resolveSafePath(storageKey);
  if (fs.existsSync(fullPath)) {
    await fs.promises.unlink(fullPath);
  }
}

module.exports = {
  savePdfFile,
  getFileReadStream,
  deleteFile,
};
