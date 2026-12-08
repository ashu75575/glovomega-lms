import { Settings } from "lucide-react";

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

export default function SettingsPlaceholderPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Institute profile, courses, lead sources, timezone, and operator account settings."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Institute configuration
          </CardTitle>
          <CardDescription>
            Default operational timezone is Asia/Kolkata and currency is INR.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border border-border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Settings />
              </EmptyMedia>
              <EmptyTitle>Configuration management pending</EmptyTitle>
              <EmptyDescription>
                Course catalogue, lead sources, and institute preference editors
                will be added in the configuration milestone.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    </div>
  );
}
