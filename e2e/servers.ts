export const WORKERS = 4;

export const serverOrigin = (index: number) =>
  `http://localhost:${3119 + index}`;

export const origin = serverOrigin(
  Number(process.env.TEST_PARALLEL_INDEX ?? 0),
);

export const workerDatabase = (url: string, index: number) => {
  const database = new URL(url);
  database.pathname += `_${index}`;
  return database.href;
};
