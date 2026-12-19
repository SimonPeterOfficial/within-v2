import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { typography } from "@/lib/design";
import Text from "./Text";

const variants = Object.keys(typography) as Array<keyof typeof typography>;

const meta = {
  title: "Foundations/Text",
  component: Text,
  args: {
    variant: "body",
    children: "You can slow down here.",
  },
  argTypes: {
    variant: { control: "select", options: variants },
  },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TypeScale: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {variants.map((variant) => (
        <div key={variant} className="flex flex-col gap-1">
          <span className="font-mono text-xs text-ui-faint">{variant}</span>
          <Text variant={variant}>You can slow down here.</Text>
        </div>
      ))}
    </div>
  ),
};
