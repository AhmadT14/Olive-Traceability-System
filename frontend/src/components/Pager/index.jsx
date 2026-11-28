import Button from "../Button";
import "./style.css";

// Page numbers to show: the first, the last and the ones next to the current
// page, with null where some are left out ("1 ... 4 5 6 ... 9").
function pageNumbers(page, pages) {
  const shown = new Set([0, pages - 1, page - 1, page, page + 1]);
  const list = [];
  for (let i = 0; i < pages; i += 1) {
    if (shown.has(i)) list.push(i);
    else if (list[list.length - 1] !== null) list.push(null);
  }
  return list;
}

// Under a usePagedList table: how many rows there are and which ones show,
// then the page buttons when there is more than one page.
export default function Pager({ list }) {
  if (!list.rows || list.total === 0) return null;
  const last = list.first + list.rows.length - 1;
  const several = list.pages > 1;

  return (
    <div className="pager">
      <p className="pager__summary" role="status">
        {several
          ? `Showing ${list.first} to ${last} of ${list.total}`
          : `Showing all ${list.total}`}
      </p>
      {several && (
        <nav className="pager__nav" aria-label="Pages">
          <Button
            variant="secondary"
            onClick={() => list.goTo(list.page - 1)}
            disabled={list.page === 0}
          >
            Previous
          </Button>
          <ol className="pager__numbers">
            {pageNumbers(list.page, list.pages).map((i, n) =>
              i === null ? (
                <li key={`gap${n}`} className="pager__gap" aria-hidden="true">
                  ...
                </li>
              ) : (
                <li key={i}>
                  <button
                    type="button"
                    className={`pager__number${
                      i === list.page ? " pager__number--current" : ""
                    }`}
                    aria-current={i === list.page ? "page" : undefined}
                    aria-label={`Page ${i + 1}`}
                    onClick={() => list.goTo(i)}
                  >
                    {i + 1}
                  </button>
                </li>
              ),
            )}
          </ol>
          <Button
            variant="secondary"
            onClick={() => list.goTo(list.page + 1)}
            disabled={list.page === list.pages - 1}
          >
            Next
          </Button>
          <span className="pager__where">
            Page {list.page + 1} of {list.pages}
          </span>
        </nav>
      )}
    </div>
  );
}
