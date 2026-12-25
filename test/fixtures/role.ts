import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** A minimal role: a selectable model name that routes to the lab's fake model. */
export default function role(pi: ExtensionAPI) {
  pi.registerVirtualModel({
    provider: "lab",
    id: "role",
    name: "Lab role",
    route: (_request, ctx) => ({ model: ctx.modelRegistry.find("fake", "fake")!, thinkingLevel: "off" }),
  });
}
