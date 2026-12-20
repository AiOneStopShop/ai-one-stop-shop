# iPhone review for AI One Stop Shop

Review the [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines) before changing iPhone behavior. This is a responsive website. Use browser semantics and platform controls. Native-only guidance needs a web equivalent or a documented exception.

## Check each changed journey

- [Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios) and [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) — rotate during a task. Test with Safari bars visible, the keyboard expanded and the analytics choice open. Keep the last option reachable. Preserve zoom and respect the home indicator.
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) — use 44 CSS pixels as the web target for primary touch controls, based on Apple's default 44-point iOS control size. Check spacing and contrast. Reflow text at 200% and verify actual Safari Page Zoom separately.
- [VoiceOver](https://developer.apple.com/design/human-interface-guidelines/voiceover) — use visible control names, semantic roles, announced state and logical focus order. Verify result count, filter state, comparison and return focus by ear.
- [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) — respect Reduce Motion for transitions and programmatic scrolling. Keep results understandable without animation. Check captions and the final greeting frame.
- [Searching](https://developer.apple.com/design/human-interface-guidelines/searching) and [Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy) — use the Search return key. Keep typing silent. Do not start audio capture on page load or access browser speech constructors on iOS. Preserve the keyboard dictation fallback while hands-free discovery remains under development. Ask for access in context and retain the task after denial. Keep mode changes voluntary.

## Verification

Run tests/ios-layout.spec.ts and tests/grace-iphone.spec.ts with Playwright WebKit against a built preview, plus the accessibility, comparison, consent and Grace regression suites. Include a mobile viewport and touch support. The local sample directory can lack a second page. Check pagination against the populated preview separately.

Record the build, device, iOS version, settings, steps and outcome. WebKit emulation cannot verify VoiceOver speech, hardware microphone access, the iOS keyboard or real safe-area geometry. Keep physical checks open until observed.
