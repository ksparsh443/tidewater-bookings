// Object storage for uploaded papers and finance exports (Azure Blob Storage),
// so nothing is kept on the instance's disk.
const { BlobServiceClient } = require('@azure/storage-blob');
const config = require('./config');

let service;
function getService() {
  if (service) return service;
  const { connectionString, accountUrl } = config.storage;
  if (connectionString) {
    service = BlobServiceClient.fromConnectionString(connectionString);
  } else if (accountUrl) {
    const { DefaultAzureCredential } = require('@azure/identity');
    service = new BlobServiceClient(accountUrl, new DefaultAzureCredential());
  } else {
    throw new Error('Set AZURE_STORAGE_ACCOUNT_URL or AZURE_STORAGE_CONNECTION_STRING');
  }
  return service;
}

const ensured = new Set();
async function container(name) {
  const client = getService().getContainerClient(name);
  if (config.storage.createContainers && !ensured.has(name)) {
    await client.createIfNotExists();
    ensured.add(name);
  }
  return client;
}

async function putObject(containerName, blobName, body, contentType) {
  const client = (await container(containerName)).getBlockBlobClient(blobName);
  await client.uploadData(body, { blobHTTPHeaders: { blobContentType: contentType || 'application/octet-stream' } });
  return blobName;
}

// Resolves to null when the blob does not exist.
async function getObjectStream(containerName, blobName) {
  const client = (await container(containerName)).getBlobClient(blobName);
  try {
    const res = await client.download();
    return { stream: res.readableStreamBody, contentType: res.contentType, contentLength: res.contentLength };
  } catch (err) {
    if (err.statusCode === 404) return null;
    throw err;
  }
}

module.exports = { putObject, getObjectStream };
