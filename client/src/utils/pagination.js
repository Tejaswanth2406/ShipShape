export async function fetchAllPages(fetchPage, pageSize = 100) {
  const first = await fetchPage({ page: 1, limit: pageSize })
  const records = [...(first.services || first.releases || first.incidents || first.activities || [])]
  const totalPages = first.pagination?.totalPages || 1

  for (let page = 2; page <= totalPages; page += 1) {
    const result = await fetchPage({ page, limit: pageSize })
    const next = result.services || result.releases || result.incidents || result.activities || []
    records.push(...next)
  }

  return records
}
