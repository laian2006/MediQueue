/** All business queries and appendTicketEvent must use this same checked-out client. */
export async function withTransaction(pool, operation) {
  const client = await pool.connect();
  // WBS 3.8: while a client is checked out the pool does not listen for its errors. If PostgreSQL
  // drops the connection (pg_terminate_backend, DB restart, network), pg emits 'error' on the
  // client; unhandled, that crashes the whole API process. The running query already rejects, so
  // this listener only keeps the process alive and makes sure the dead client is discarded.
  let connectionError;
  const onConnectionError = (error) => {
    connectionError = error;
  };
  // Real pg clients are EventEmitters; minimal test doubles (audit unit tests) may not be.
  const listens = typeof client.on === 'function' && typeof client.removeListener === 'function';
  if (listens) client.on('error', onConnectionError);
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      releaseError = rollbackError; // discard a connection whose transaction cannot be cleared
    }
    throw error;
  } finally {
    if (listens) client.removeListener('error', onConnectionError);
    client.release(releaseError ?? connectionError);
  }
}
