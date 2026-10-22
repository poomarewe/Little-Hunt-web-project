export interface DatabaseClient {
  query(text: string): Promise<unknown>;
}
export function createDatabaseCheck(database?: DatabaseClient) {
  return async () => {
    if (!database) throw new Error('Database is not configured');
    await database.query('SELECT 1');
  };
}
