import type { StorybookConfig } from "@storybook/nextjs-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: {
    name: "@storybook/nextjs-vite",
    options: {},
  },
  staticDirs: ["../public"],
  core: {
    disableTelemetry: true,
  },
  async viteFinal(viteConfig) {
    // The v0 workspace serves Storybook through a proxied preview host.
    viteConfig.server = { ...viteConfig.server, allowedHosts: true };
    return viteConfig;
  },
};

export default config;
