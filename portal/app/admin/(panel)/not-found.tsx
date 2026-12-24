import Link from "next/link";

export default function PanelNotFound() {
  return (
    <div className="empty">
      <h1>Not found</h1>
      <p>This item was removed, or your role cannot open it.</p>
      <Link className="button" href="/admin/dashboard">
        Back to dashboard
      </Link>
    </div>
  );
}
