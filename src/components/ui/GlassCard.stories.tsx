import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import GlassCard from "./GlassCard";

const tones = [
  "default",
  "soft",
  "strong",
  "aurora",
  "tactile",
  "clay",
  "paper",
  "cinematic",
  "dark",
  "clear",
  "soft-glass-surface",
  "deep",
  "focus",
  "iridescent-glass",
] as const;

const meta = {
  title: "Foundations/GlassCard",
  component: GlassCard,
  args: {
    tone: "deep",
    hoverLift: false,
    sheen: false,
    children: (
      <div className="flex flex-col gap-2 p-6">
        <h3 className="font-display text-xl">A room in the world</h3>
        <p className="text-sm leading-relaxed text-ui-soft">
          Every surface in WithIn shares one border, blur, and light language.
        </p>
      </div>
    ),
  },
  argTypes: {
    tone: { control: "select", options: tones },
  },
} satisfies Meta<typeof GlassCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Deep: Story = {};

export const WithSheenAndLift: Story = { args: { sheen: true, hoverLift: true } };

export const AllTones: Story = {
  render: (args) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tones.map((tone) => (
        <GlassCard key={tone} {...args} tone={tone}>
          <div className="flex flex-col gap-1 p-6">
            <span className="font-mono text-xs uppercase tracking-widest text-ui-faint">tone</span>
            <span className="font-display text-lg">{tone}</span>
          </div>
        </GlassCard>
      ))}
    </div>
  ),
};
