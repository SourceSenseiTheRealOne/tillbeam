import { defineConfig } from "vitepress";
export default defineConfig({
  title: "Tillbeam",
  description: "Offline authorization and receipt recovery for Stellar Testnet",
  base: "/docs/",
  head: [["link", { rel: "icon", href: "/mark.svg" }]],
  themeConfig: {
    search: { provider: "local" },
    nav: [
      { text: "Try checkout", link: "https://tillbeam.netlify.app/#try" },
      {
        text: "GitHub",
        link: "https://github.com/SourceSenseiTheRealOne/tillbeam",
      },
    ],
    sidebar: [
      {
        text: "Stellar Testnet",
        items: [
          { text: "Quickstart", link: "/" },
          { text: "Wallet integration", link: "/guide" },
          { text: "Receipt recovery", link: "/recovery" },
          { text: "Security and limits", link: "/security" },
        ],
      },
    ],
  },
});
