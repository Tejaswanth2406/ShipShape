import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null

  return (
    <div className="pagination">
      <span>
        Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
        <span className="pagination-total"> · {pagination.total} records</span>
      </span>
      <div>
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={!pagination.hasPreviousPage}
          onClick={() => onPageChange(pagination.page - 1)}
        >
          <ChevronLeft size={15} /> Previous
        </button>
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={!pagination.hasNextPage}
          onClick={() => onPageChange(pagination.page + 1)}
        >
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
