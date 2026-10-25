# Live Nexus coach

The academy works in a browser on its own. For live prompts during Dueling Nexus duels, use the unpacked Brave extension at `trainer/nexus-extension/` in the local Yu-Gi-Oh workspace. It is installed on this machine as **Blue-Eyes, Lunalight and Mitsurugi Duel Coach for Nexus** version 0.5.0. The extension is a separate local tool; visiting the published academy does not install it.

1. Open `brave://extensions` and reload that unpacked extension after a build.
2. Open a Dueling Nexus duel, click the deck button until the panel says **Lunalight Coach**, and leave the Nexus Event Log open.
3. The panel gives one immediate suggestion and a reason. You click every action. **What I see** shows the visible information behind the advice.
4. Use **Helpful** or **Wrong** after a decision. The review at duel end offers the next practice focus; Lunalight reviews are saved separately from Blue-Eyes.

The local companion at `127.0.0.1:8765` supplies model guidance when running. If it is unavailable, the extension still provides conservative local guidance. A real Nexus duel remains the final live-site verification.
