// TypeScript's commonjs output turns import() into require(), which fails for
// this ESM-only package, so use a real dynamic import
const dynamicImport = new Function("m", "return import(m)") as (m: string) => Promise<any>;

let extractor: Promise<any> | null = null;

function getExtractor() {
  if (!extractor) {
    extractor = dynamicImport("@xenova/transformers")
      .then((m) => m.pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2"))
      .catch((e) => {
        extractor = null; // allow a retry after a failed download
        throw e;
      });
  }
  return extractor;
}

// Extra parameters are ignored but kept so existing calls still compile
export async function embed(
  texts: string[],
  _inputType?: "document" | "query",
  _dimensions?: number
): Promise<number[][]> {
  const extract = await getExtractor();
  const out: number[][] = [];
  for (const t of texts) {
    // mean pooling + normalize => dot product equals cosine similarity
    const r = await extract(t, { pooling: "mean", normalize: true });
    out.push(Array.from(r.data as Float32Array));
  }
  return out;
}