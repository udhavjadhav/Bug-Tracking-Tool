import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { IssueDetailContent } from "@/features/issues/IssueDetailDrawer";

export function IssueDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6">
      <Button variant="ghost" size="sm" className="-ml-2 mb-2" asChild>
        <Link to="/issues">
          <ArrowLeft className="size-4" />
          All issues
        </Link>
      </Button>
      <div className="overflow-hidden rounded-lg border bg-card">
        <IssueDetailContent
          issueId={id}
          onOpenIssue={(nextId) => navigate(`/issues/${nextId}`)}
        />
      </div>
    </div>
  );
}
