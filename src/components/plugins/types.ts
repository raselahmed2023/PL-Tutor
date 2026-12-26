import type { ComponentType } from "react";
import type { AllowedPlugin } from "@/lib/admin";
import type { WorkspaceItem, WorkspaceItemType } from "@/components/workspace/types";

export interface CoursePluginCourseContext {
  id: string;
  code: string;
  slug: string;
  title: string;
}

export interface CoursePluginProps {
  item: WorkspaceItem;
  course: CoursePluginCourseContext;
  enrollmentId: string;
}

export interface CoursePluginDefinition {
  id: AllowedPlugin;
  label: string;
  description: string;
  supportedItemTypes: WorkspaceItemType[];
  component: ComponentType<CoursePluginProps>;
  shouldRender?: (item: WorkspaceItem) => boolean;
}

export interface WorkspacePlugin {
  id: string;
  title: string;
}
