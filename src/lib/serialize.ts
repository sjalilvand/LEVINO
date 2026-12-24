// سری‌ساز امن JSON: تبدیل BigInt به Number امن و Date به ISO

export function sj(data: unknown): unknown {
  return JSON.parse(
    JSON.stringify(data, (_k, v) => {
      if (typeof v === "bigint") {
        return v <= BigInt(Number.MAX_SAFE_INTEGER) && v >= BigInt(-Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString();
      }
      return v;
    })
  );
}
