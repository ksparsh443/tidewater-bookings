// All hosts, endpoints and credentials come from the environment.
// On the Azure VM they are set in /etc/tidewater/bookings.env (see deploy/).
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error('Missing required environment variable ' + name);
  return value;
}

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  shutdownTimeoutMs: parseInt(process.env.SHUTDOWN_TIMEOUT_MS || '10000', 10),
  db: {
    host: required('DB_HOST'),
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    database: process.env.DB_NAME || 'tidewater',
  },
  financeUrl: process.env.FINANCE_URL,
  storage: {
    // Either a connection string (local dev / Azurite) or an account URL used with
    // the VM's managed identity (DefaultAzureCredential).
    connectionString: process.env.AZURE_STORAGE_CONNECTION_STRING,
    accountUrl: process.env.AZURE_STORAGE_ACCOUNT_URL,
    papersContainer: process.env.PAPERS_CONTAINER || 'papers',
    exportsContainer: process.env.EXPORTS_CONTAINER || 'finance-exports',
    createContainers: process.env.AZURE_STORAGE_CREATE_CONTAINERS === 'true',
  },
};
