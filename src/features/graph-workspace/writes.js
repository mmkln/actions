// Both views of the same graph must wait for writes started on a previous visit.
// A failed write is reported to its caller, but must not poison the next read.
export function createGraphWrites() {
  let settled = Promise.resolve();
  return {
    run(write) {
      const result = settled.then(write);
      settled = result.then(() => {}, () => {});
      return result;
    },
    settled: () => settled,
  };
}
