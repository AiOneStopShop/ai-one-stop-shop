-- Manual release only. Never run in a build or automatic migration.
-- Deploy the reviewed app to production first. Confirm the rollback target.
-- Run as database owner. Default mode rehearses and rolls back.
-- Only with release approval change the mode AND final ROLLBACK to COMMIT.
-- To undo, use mode 'undo' and COMMIT. Restore Vercel separately if needed.
-- The private snapshot preserves original fields. Retain for the rollback window.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
DO $release$
DECLARE
  mode text := 'rehearse';
  category uuid;
  key_slug constant text := 'accessibility-assistive-ai';
BEGIN
  IF mode NOT IN ('rehearse','publish','undo') THEN RAISE EXCEPTION 'Invalid release mode'; END IF;
  LOCK TABLE public.categories, public.tools, public.tool_categories IN SHARE ROW EXCLUSIVE MODE;
  IF mode = 'undo' THEN
    SELECT DISTINCT category_id INTO STRICT category FROM release_a11y_49.snapshot;
    IF (SELECT count(*) FROM release_a11y_49.snapshot s JOIN public.tools t ON t.id=s.id
          WHERE t.updated_at=s.released_at) <> 20
       OR (SELECT count(*) FROM public.tool_categories WHERE category_id=category) <> 20
       OR NOT EXISTS (SELECT FROM public.categories WHERE id=category AND slug=key_slug)
       OR EXISTS (SELECT FROM release_a11y_49.snapshot s WHERE NOT EXISTS
         (SELECT FROM public.tool_categories c WHERE c.category_id=category AND c.tool_id=s.id AND c.is_primary=s.primary_link))
       THEN RAISE EXCEPTION 'Release changed. Review manually before restoring'; END IF;
    DELETE FROM public.tool_categories WHERE category_id=category;
    UPDATE public.tools t SET status=s.status,tags=s.tags,platforms=s.platforms,
      a11y_notes=s.a11y_notes,source_url=s.source_url,pricing_summary=s.pricing_summary
      FROM release_a11y_49.snapshot s WHERE t.id=s.id;
    DELETE FROM public.categories WHERE id=category AND slug=key_slug;
    RETURN;
  END IF;
  CREATE TEMP TABLE reviewed ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset($data$
[
  {
    "slug": "apple-live-speech-personal-voice",
    "expected": "2026-12-07 15:43:34.831145+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "iPadOS",
      "Mac",
      "watchOS"
    ],
    "tags": [
      "a11y-speech-communication",
      "a11y-microphone"
    ],
    "source": "https://support.apple.com/en-us/104993",
    "price": "Included on compatible Apple devices.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Speak typed messages using Live Speech or make a voice from your recordings.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Apple",
      "privacy": "Apple describes on-device processing. Check which apps and devices may use the voice.",
      "known_limits": "Personal Voice requires a supported device and language. Live Speech also works with system voices.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Included on compatible Apple devices.",
      "safety_lines": []
    }
  },
  {
    "slug": "apple-voice-control",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "iPadOS",
      "Mac"
    ],
    "tags": [
      "a11y-mobility-handsfree",
      "a11y-microphone"
    ],
    "source": "https://support.apple.com/guide/iphone/use-voice-control-iph2c21a3c88/ios",
    "price": "Built into supported Apple devices.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Use spoken commands to select controls and dictate text on iPhone.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Apple",
      "privacy": "The microphone listens for commands. Pause it before private conversations.",
      "known_limits": "Command names and language support vary. Try the numbered overlay when labels are unclear.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Built into supported Apple devices.",
      "safety_lines": []
    }
  },
  {
    "slug": "ava-captions",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "Android",
      "Web",
      "Desktop"
    ],
    "tags": [
      "a11y-hearing-captions",
      "a11y-human-help",
      "a11y-microphone"
    ],
    "source": "https://www.ava.me/pricing",
    "price": "Free sessions up to 40 minutes. Paid plans available.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Follow a conversation in captions and review the session limits.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Ava",
      "privacy": "Ask participants before captioning. Check whether transcripts are saved or shared.",
      "known_limits": "The free plan limits session length. Verify names and numbers with the speaker.",
      "human_help": "Ava offers human Scribe captions on selected plans. Arrange this in advance.",
      "price_read": "Reviewed December 16, 2026. Free sessions up to 40 minutes. Paid plans available.",
      "safety_lines": []
    }
  },
  {
    "slug": "be-my-eyes",
    "expected": "2026-12-08 19:01:27.391617+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "Android",
      "Desktop"
    ],
    "tags": [
      "a11y-seeing-reading",
      "a11y-camera",
      "a11y-human-help",
      "a11y-microphone"
    ],
    "source": "https://www.bemyeyes.com/",
    "price": "Volunteer calls are free.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Ask a volunteer to look at a live video or use an AI description.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Be My Eyes",
      "privacy": "A volunteer can see the camera view during a call. Keep IDs, faces and private documents out of frame.",
      "known_limits": "Lighting and framing affect descriptions. Confirm important details with someone you trust.",
      "human_help": "You can call a human volunteer for visual help.",
      "price_read": "Reviewed December 16, 2026. Volunteer calls are free.",
      "safety_lines": [
        "These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.",
        "Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."
      ]
    }
  },
  {
    "slug": "envision-ally",
    "expected": "2026-12-08 19:01:27.391617+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "Android"
    ],
    "tags": [
      "a11y-seeing-reading",
      "a11y-camera"
    ],
    "source": "https://afb.org/aw/summer2025/ally-ai-app-review",
    "price": "Current vendor price unconfirmed. Check separately for hardware costs.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Ask questions about an image using Ally. The source is an American Foundation for the Blind review.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Envision",
      "privacy": "The review describes syncing across devices. Check account and image settings before sharing photos.",
      "known_limits": "The review is from 2025. Current features, availability and limits need confirmation.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Current vendor price unconfirmed. Check separately for hardware costs.",
      "safety_lines": [
        "These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.",
        "Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."
      ]
    }
  },
  {
    "slug": "genio-notes",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "Web",
      "iOS",
      "Android",
      "Windows",
      "Mac"
    ],
    "tags": [
      "a11y-focus-planning-learning",
      "a11y-microphone"
    ],
    "source": "https://genio.co/blog/goodbye-glean-hello-genio",
    "price": "Individual price unconfirmed. Check institutional access.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Identify Genio Notes as the successor to Glean for taking study notes.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Genio",
      "privacy": "Get permission before recording lessons. Check your school’s storage and sharing rules.",
      "known_limits": "Institutional access and individual plans can differ. Ask your school which features are available.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Individual price unconfirmed. Check institutional access.",
      "safety_lines": []
    }
  },
  {
    "slug": "goblin-tools",
    "expected": "2026-12-07 16:08:44.053812+00",
    "prior": "published",
    "platforms": [
      "Web",
      "iOS",
      "Android"
    ],
    "tags": [
      "a11y-focus-planning-learning"
    ],
    "source": "https://goblin.tools/About",
    "price": "Core website free. Mobile apps and some advanced features cost extra.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Break an overwhelming task into smaller steps with Magic ToDo.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Goblin Tools",
      "privacy": "Use fictional names. Do not paste confidential work or school information.",
      "known_limits": "Generated steps may leave out dependencies or assume an unrealistic pace.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Core website free. Mobile apps and some advanced features cost extra.",
      "safety_lines": []
    }
  },
  {
    "slug": "google-live-transcribe",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "Android"
    ],
    "tags": [
      "a11y-hearing-captions",
      "a11y-microphone"
    ],
    "source": "https://www.android.com/accessibility/audio/",
    "price": "Android accessibility features. Device compatibility varies.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Use Live Transcribe for nearby speech and Live Caption for audio playing on Android.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Google",
      "privacy": "Live Transcribe uses the microphone. Check transcription history before lending the phone.",
      "known_limits": "Languages and offline support vary by phone. Check the features separately.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Android accessibility features. Device compatibility varies.",
      "safety_lines": []
    }
  },
  {
    "slug": "google-lookout",
    "expected": "2026-12-08 19:01:27.391617+00",
    "prior": "draft",
    "platforms": [
      "Android"
    ],
    "tags": [
      "a11y-seeing-reading",
      "a11y-camera"
    ],
    "source": "https://support.google.com/accessibility/android/answer/9031274?hl=en",
    "price": "Free Android app. Check Google Play in your region.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Point an Android camera at printed text or switch modes to explore an image.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Google",
      "privacy": "Check camera and image permissions. Avoid capturing people or sensitive paperwork.",
      "known_limits": "The selected mode, camera angle and lighting affect what gets read.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free Android app. Check Google Play in your region.",
      "safety_lines": [
        "These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.",
        "Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."
      ]
    }
  },
  {
    "slug": "google-project-gameface",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "Windows",
      "Android"
    ],
    "tags": [
      "a11y-mobility-handsfree",
      "a11y-camera"
    ],
    "source": "https://blog.google/innovation-and-ai/products/google-project-gameface/",
    "price": "Open source. Compatible camera and device required.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Control a pointer with head movements and facial gestures using Project Gameface.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Google",
      "privacy": "A camera observes facial movements. Check permissions and close the app when finished.",
      "known_limits": "This is an open-source project. Check platform setup and how to pause tracking before relying on it.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Open source. Compatible camera and device required.",
      "safety_lines": [
        "These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.",
        "Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."
      ]
    }
  },
  {
    "slug": "microsoft-immersive-reader",
    "expected": "2026-12-07 15:43:34.831145+00",
    "prior": "draft",
    "platforms": [
      "Web",
      "Windows",
      "Mac",
      "iOS"
    ],
    "tags": [
      "a11y-seeing-reading",
      "a11y-focus-planning-learning"
    ],
    "source": "https://support.microsoft.com/en-us/education/learning-accelerators/use-immersive-reader-in-microsoft-edge?shownav=false",
    "price": "Included in supported Microsoft products. Host product costs may vary.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Open a supported page in Edge to adjust reading layout or hear it read aloud.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Microsoft",
      "privacy": "Try a public article first. Check organizational policies before using online voices with private material.",
      "known_limits": "Reader mode is not available for every page or app.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Included in supported Microsoft products. Host product costs may vary.",
      "safety_lines": []
    }
  },
  {
    "slug": "otter-ai",
    "expected": "2026-12-08 20:49:19.849531+00",
    "prior": "draft",
    "platforms": [
      "Web",
      "Desktop",
      "Android"
    ],
    "tags": [
      "a11y-hearing-captions",
      "a11y-microphone"
    ],
    "source": "https://otter.ai/pricing",
    "price": "Basic is free. Paid plans add capacity.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Review an automatic meeting transcript and the Basic plan limits.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Otter.ai",
      "privacy": "Tell everyone before recording. Review meeting bot, auto-share and transcript access settings.",
      "known_limits": "Check who said what, especially when voices overlap. Minutes and imports are limited by plan.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Basic is free. Paid plans add capacity.",
      "safety_lines": []
    }
  },
  {
    "slug": "rylo",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "Android",
      "Desktop"
    ],
    "tags": [
      "a11y-hearing-captions",
      "a11y-speech-communication",
      "a11y-microphone"
    ],
    "source": "https://help.rylo.com/en/articles/5811619-is-rylo-free",
    "price": "Free for eligible registered users. Check terms for other services.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Read captions during calls and check who qualifies for the free service.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Rylo",
      "privacy": "Calls involve sensitive audio and text. Review registration and transcript handling before setup.",
      "known_limits": "Registration and eligibility rules apply. Availability varies by location and service.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free for eligible registered users. Check terms for other services.",
      "safety_lines": []
    }
  },
  {
    "slug": "seeing-ai",
    "expected": "2026-12-08 19:01:27.391617+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "Android"
    ],
    "tags": [
      "a11y-seeing-reading",
      "a11y-camera"
    ],
    "source": "https://www.seeingai.com/",
    "price": "Free app on supported devices.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Use Seeing AI to hear descriptions of text and photos.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Microsoft",
      "privacy": "Check what is in the camera frame. Avoid sharing photos with identifying details.",
      "known_limits": "Recognition can omit text or confuse objects, especially in poor lighting.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free app on supported devices.",
      "safety_lines": [
        "These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.",
        "Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."
      ]
    }
  },
  {
    "slug": "speechify",
    "expected": "2026-12-07 19:47:41.845402+00",
    "prior": "published",
    "platforms": [
      "Web",
      "iOS",
      "Android",
      "Chrome"
    ],
    "tags": [
      "a11y-seeing-reading"
    ],
    "source": "https://speechify.com/pricing",
    "price": "Free tier with paid upgrades. Check the billing period before subscribing.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Listen to text, documents and web pages with the free reader.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Speechify",
      "privacy": "Remove private details before uploading a document. Check library sync settings.",
      "known_limits": "Voice choices, reading speed and usage limits differ by plan.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free tier with paid upgrades. Check the billing period before subscribing.",
      "safety_lines": []
    }
  },
  {
    "slug": "talon",
    "expected": "2026-12-07 22:32:03.921084+00",
    "prior": "published",
    "platforms": [
      "Windows",
      "macOS",
      "Linux"
    ],
    "tags": [
      "a11y-mobility-handsfree",
      "a11y-microphone"
    ],
    "source": "https://talonvoice.com/",
    "price": "Base download available. Talon+ offers paid extras.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Use voice commands to operate desktop apps and enter text.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Talon",
      "privacy": "Check microphone permissions and the speech engine you select. Pause listening during private conversations.",
      "known_limits": "Plan time to install commands and learn vocabulary. Linux support lists X11.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Base download available. Talon+ offers paid extras.",
      "safety_lines": []
    }
  },
  {
    "slug": "tiimo",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "iPadOS",
      "watchOS",
      "Android",
      "Web"
    ],
    "tags": [
      "a11y-focus-planning-learning"
    ],
    "source": "https://www.tiimoapp.com/faq",
    "price": "Free version available. Web access requires a trial or Pro.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Organize a day using a visual schedule and timers.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Tiimo",
      "privacy": "A planner can reveal routines and appointments. Check access before syncing calendars.",
      "known_limits": "The web planner requires a trial or paid plan. Check renewal settings before starting a trial.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free version available. Web access requires a trial or Pro.",
      "safety_lines": []
    }
  },
  {
    "slug": "voice-dream-reader",
    "expected": "2026-12-07 15:43:34.831145+00",
    "prior": "draft",
    "platforms": [
      "iOS",
      "iPadOS",
      "Mac"
    ],
    "tags": [
      "a11y-seeing-reading"
    ],
    "source": "https://apps.apple.com/us/app/voice-dream-reader/id496177674",
    "price": "Free download with in-app purchases. Confirm subscription requirements.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Listen to PDFs and other documents with reading controls.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Voice Dream",
      "privacy": "Check cloud folders and library sync before importing private files.",
      "known_limits": "Scanned pages may need text recognition. Check whether the voice you want costs extra.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Free download with in-app purchases. Confirm subscription requirements.",
      "safety_lines": []
    }
  },
  {
    "slug": "voiceitt",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "Web",
      "iOS",
      "Android"
    ],
    "tags": [
      "a11y-speech-communication",
      "a11y-microphone"
    ],
    "source": "https://voiceitt.com/",
    "price": "Trial advertised. Ongoing cost unconfirmed.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Explore speech recognition designed for atypical speech.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Voiceitt",
      "privacy": "Voice recordings can identify you. Review account and recording terms before supplying speech samples.",
      "known_limits": "An account and setup may be needed. Check fit with your speech and device during a trial.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Trial advertised. Ongoing cost unconfirmed.",
      "safety_lines": []
    }
  },
  {
    "slug": "windows-voice-access",
    "expected": "2026-12-07 15:53:25.125019+00",
    "prior": "draft",
    "platforms": [
      "Windows"
    ],
    "tags": [
      "a11y-mobility-handsfree",
      "a11y-offline",
      "a11y-microphone"
    ],
    "source": "https://support.microsoft.com/en-us/accessibility/windows/voice-access/use-voice-access-to-control-your-pc-author-text-with-your-voice",
    "price": "Included with supported Windows 11 systems.",
    "notes": {
      "who_recommends": "Selected through a review of the linked documentation. No endorsement is implied.",
      "checked": "Use spoken commands to operate Windows 11 and edit text.",
      "not_checked": "We did not test this product with assistive devices or audit its data practices.",
      "testing_status": "Documentation review only, December 16, 2026.",
      "ownership": "Microsoft",
      "privacy": "Microsoft describes on-device speech recognition. Turn off the microphone when you finish.",
      "known_limits": "Requires supported Windows 11 hardware and language setup. Download the speech model first.",
      "human_help": "We could not verify a live person as a backup for this task.",
      "price_read": "Reviewed December 16, 2026. Included with supported Windows 11 systems.",
      "safety_lines": []
    }
  }
]
$data$::jsonb) AS x(slug text,expected timestamptz,prior text,platforms text[],tags text[],source text,price text,notes jsonb);
  ALTER TABLE reviewed ADD PRIMARY KEY(slug);
  IF EXISTS (SELECT FROM public.categories WHERE slug=key_slug)
    OR (SELECT count(*) FROM reviewed) <> 20
    OR (SELECT count(*) FROM reviewed WHERE prior='draft') <> 17
    OR (SELECT count(*) FROM reviewed WHERE prior='published') <> 3
    OR (SELECT count(*) FROM reviewed r JOIN public.tools t USING(slug)
        WHERE t.status=r.prior AND t.updated_at=r.expected AND t.website_url LIKE 'https://%') <> 20
    OR EXISTS (SELECT FROM reviewed WHERE source NOT LIKE 'https://%' OR NOT notes ?& ARRAY[
      'who_recommends','checked','not_checked','testing_status','ownership','privacy','known_limits','human_help','price_read'])
    THEN RAISE EXCEPTION 'Catalog or review changed. Recheck before launch'; END IF;
  CREATE SCHEMA release_a11y_49;
  REVOKE ALL ON SCHEMA release_a11y_49 FROM PUBLIC;
  INSERT INTO public.categories(slug,name,description)
    VALUES(key_slug,'Accessibility & assistive AI tools',$copy$Find AI tools that people use for seeing, hearing, speaking, moving, focus, and learning. Where we have written them, each tool's page says what we checked, what we did not, and what the tool's own pages say about your voice, camera, or files. Where we can, each tool's page shows the date we read it, and details can change.$copy$) RETURNING id INTO category;
  CREATE TABLE release_a11y_49.snapshot AS
    SELECT t.id,t.status,t.tags,t.platforms,t.source_url,t.pricing_summary,t.a11y_notes,
      category AS category_id, NULL::timestamptz AS released_at,
      NOT EXISTS (SELECT FROM public.tool_categories c WHERE c.tool_id=t.id AND c.is_primary) AS primary_link
    FROM public.tools t JOIN reviewed USING(slug);
  ALTER TABLE release_a11y_49.snapshot ENABLE ROW LEVEL SECURITY;
  INSERT INTO public.tool_categories(tool_id,category_id,is_primary)
    SELECT id,category_id,primary_link FROM release_a11y_49.snapshot;
  UPDATE public.tools t SET
    tags=ARRAY(SELECT DISTINCT tag FROM unnest(t.tags || r.tags || ARRAY[key_slug]) tag ORDER BY tag),
    platforms=r.platforms,source_url=r.source,pricing_summary=r.price,
    a11y_notes=coalesce(t.a11y_notes,'{}'::jsonb) || r.notes,status='published'
    FROM reviewed r WHERE t.slug=r.slug;
  UPDATE release_a11y_49.snapshot s SET released_at=t.updated_at FROM public.tools t WHERE s.id=t.id;
  IF (SELECT count(*) FROM public.tools t JOIN public.tool_categories c ON t.id=c.tool_id
        WHERE c.category_id=category AND t.status='published' AND key_slug=ANY(t.tags)) <> 20
    OR (SELECT count(*) FROM reviewed WHERE 'a11y-camera'=ANY(tags)) <> 5
    OR EXISTS (SELECT FROM public.tools t JOIN reviewed r USING(slug) WHERE 'a11y-camera'=ANY(t.tags)
      AND t.a11y_notes->'safety_lines' IS DISTINCT FROM $lines$["These tools can make mistakes. Do not rely on them alone for medicine, doses, allergies, or anything where a mistake could hurt you. Check with another person, the printed label, or your pharmacist.","Do not use this tool to find your way or to spot obstacles. We have not reviewed it for that."]$lines$::jsonb)
    OR (SELECT array_agg(t.slug ORDER BY t.slug) FROM public.tools t JOIN reviewed r USING(slug)
          WHERE 'a11y-human-help'=ANY(t.tags)) IS DISTINCT FROM ARRAY['ava-captions','be-my-eyes']
    THEN RAISE EXCEPTION 'Listing, filter or safety check failed'; END IF;
  IF mode='rehearse' THEN RAISE EXCEPTION SQLSTATE 'Z0049' USING MESSAGE='Rehearsal complete'; END IF;
EXCEPTION WHEN SQLSTATE 'Z0049' THEN RAISE NOTICE 'Rehearsal passed. No changes retained.';
END
$release$;
ROLLBACK;
