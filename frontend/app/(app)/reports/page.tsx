import { BarChart3 } from "lucide-react";

export const instant = false;
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function ReportsPlaceholderPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description="Conversion, source, course, and follow-up performance reports."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Analytical reporting
          </CardTitle>
          <CardDescription>
            Date-bounded cohort and admission metrics are not implemented in
            this milestone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border border-border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BarChart3 />
              </EmptyMedia>
              <EmptyTitle>Reports module pending</EmptyTitle>
              <EmptyDescription>
                Daily, weekly, monthly, and custom date-range analytics will
                appear here once lead and report aggregations are enabled.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    </div>
  );
}
