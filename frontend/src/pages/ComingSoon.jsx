import Card from "../components/ui/Card";

/*
  Temporary placeholder for dashboard routes whose feature page
  hasn't been migrated into the new dashboard shell yet. Used only
  during the incremental UI redesign so the sidebar is fully
  navigable without 404s while each feature page is ported over in
  the next pass. Existing functionality for these features is NOT
  lost — it's just not yet wired into this new route shell.
*/
export default function ComingSoon({ label }) {
  return (
    <Card>
      <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
        {label}
      </h2>
      <p style={{ margin: 0, fontSize: 13.5, color: "#64748b" }}>
        This page is being migrated into the new dashboard shell in the next pass. The feature itself still works — it isn't lost.
      </p>
    </Card>
  );
}