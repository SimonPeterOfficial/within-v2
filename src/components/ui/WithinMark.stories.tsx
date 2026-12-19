import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import WithinMark from "./WithinMark";

const meta = {
  title: "Foundations/WithinMark",
  component: WithinMark,
  args: { variant: "wordmark", size: 32, tone: "white" },
  argTypes: {
    variant: { control: "select", options: ["mark", "wordmark", "stacked", "mono", "diamond"] },
    tone: { control: "inline-radio", options: ["white", "dark", "gold"] },
    size: { control: { type: "range", min: 16, max: 128, step: 4 } },
  },
} satisfies Meta<typeof WithinMark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wordmark: Story = {};

export const Mark: Story = { args: { variant: "mark", size: 48 } };

export const Stacked: Story = { args: { variant: "stacked", size: 64 } };

export const AllVariants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-end gap-10">
      {(["mark", "wordmark", "stacked", "mono", "diamond"] as const).map((variant) => (
        <div key={variant} className="flex flex-col items-center gap-3">
          <WithinMark {...args} variant={variant} />
          <span className="font-mono text-xs text-ui-faint">{variant}</span>
        </div>
      ))}
    </div>
  ),
};
