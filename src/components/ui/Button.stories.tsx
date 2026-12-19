import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import Button from "./Button";

const meta = {
  title: "Foundations/Button",
  component: Button,
  args: {
    children: "Enter the world",
    variant: "elysian",
    size: "md",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "gradient", "elysian", "outline", "ghost", "light"],
    },
    size: { control: "inline-radio", options: ["sm", "md", "lg", "xl"] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Elysian: Story = {};

export const Primary: Story = { args: { variant: "primary" } };

export const Gradient: Story = { args: { variant: "gradient" } };

export const Outline: Story = { args: { variant: "outline" } };

export const Ghost: Story = { args: { variant: "ghost" } };

export const Light: Story = { args: { variant: "light" } };

export const Loading: Story = { args: { loading: true } };

export const Disabled: Story = { args: { disabled: true } };

export const AsLink: Story = { args: { href: "/discover", children: "Discover" } };

export const AllVariants: Story = {
  render: (args) => (
    <div className="flex flex-col gap-6">
      {(["sm", "md", "lg", "xl"] as const).map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-4">
          {(["elysian", "primary", "gradient", "outline", "ghost", "light"] as const).map((variant) => (
            <Button key={variant} {...args} size={size} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>
      ))}
    </div>
  ),
};
