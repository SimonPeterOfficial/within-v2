import type { Decorator, Preview } from "@storybook/nextjs-vite";
import { useEffect, type ReactNode } from "react";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import "../src/app/globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const fontVariables = [geistSans.variable, geistMono.variable, fraunces.variable];

/**
 * Mirrors the root layout: font variables + `data-theme` on <html>, so the
 * same globals.css tokens resolve exactly as they do in the app.
 */
function WithinWorld({ theme, children }: { theme: "dark" | "light"; children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add(...fontVariables, "antialiased");
    root.dataset.theme = theme;
  }, [theme]);

  return (
    <div
      className="min-h-full p-8 font-sans text-ui-ink"
      style={{ background: theme === "dark" ? "var(--ely-bg)" : "var(--background)" }}
    >
      {children}
    </div>
  );
}

const withWithinWorld: Decorator = (Story, context) => (
  <WithinWorld theme={context.globals.theme === "light" ? "light" : "dark"}>
    <Story />
  </WithinWorld>
);

const preview: Preview = {
  decorators: [withWithinWorld],
  globalTypes: {
    theme: {
      description: "WithIn world theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "dark", title: "ELYSIAN dark" },
          { value: "light", title: "Crystal light (legacy)" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "dark",
  },
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: "todo",
    },
  },
};

export default preview;
