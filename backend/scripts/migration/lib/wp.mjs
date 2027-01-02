import { fetchJson } from "./download.mjs";

/** Minimal WordPress REST client; all requests pass the host allowlist. */
export const createWpClient = ({ base, hosts, fetchImpl = fetch, retryDelayMs }) => {
  const getAll = async (path, params) => {
    const out = [];
    let page = 1;
    let totalPages = 1;
    do {
      const qs = new URLSearchParams({ ...params, per_page: "100", page: String(page) });
      const { data, headers } = await fetchJson(`${base}${path}?${qs}`, {
        fetchImpl,
        allowedHosts: hosts,
        retryDelayMs,
      });
      if (!Array.isArray(data)) throw new Error(`Unexpected WP response for ${path}`);
      if (page === 1) totalPages = parseInt(headers.get("x-wp-totalpages") || "1", 10) || 1;
      out.push(...data);
      if (data.length < 100) break;
      page++;
    } while (page <= totalPages);
    return out;
  };
  return {
    posts: () => getAll("/posts", { _fields: "id,slug,title,date_gmt" }),
    postTags: () => getAll("/posts", { _fields: "id,slug,title,tags" }),
    tags: () => getAll("/tags", { _fields: "id,name" }),
    comments: () =>
      getAll("/comments", {
        _fields: "id,post,parent,author_name,author_url,date,date_gmt,content,status",
        orderby: "id",
        order: "asc",
      }),
  };
};
