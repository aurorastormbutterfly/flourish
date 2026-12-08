# Flourish

Flourish is an app designed to help people living with chronic conditions. Most people living with a chronic condition already have a deep understanding of the different triggers that can push them close to their threshold and cause a flare-up. However, holding a complex map of overlapping and interweaving triggers in your mind, tracking them, and weighing every daily choice against them to judge the probability of a flare-up is exhausting. It carries immense cognitive load for anyone, and is especially hard to maintain when you already feel unwell or are dealing with reduced capacity because of your condition. Many people try to avoid every trigger as much as possible, making big sacrifices "just in case" because it feels easier than trying to track everything pushing them towards their threshold. Inevitably though, it is not easier in practice, especially when a chronic condition makes consistency genuinely difficult.

There are myriad tracking apps that give insights into individual daily habits such as sleep trackers, exercise apps, food diaries, and menstrual cycle trackers. Each can offer valuable information on its own, yet monitoring all of them separately and trying to make sensible decisions from scattered outputs does not get any easier.

Flourish aims to take that hard work out of the equation. It is being built as a highly customisable, personalised trigger tracking system that is simple and convenient to update at any time, pulling data from third-party apps and devices while also letting you log directly in quick, low-friction ways. Alongside universal daily habits and activities, it tracks condition-specific details such as flare-ups, symptoms, and medication, plus custom fields you choose yourself. Bringing everything into one place enables ongoing pattern analysis across your daily life, alerting you when emerging patterns suggest you may be at risk of a flare-up and offering specific actions tailored to your current triggers in real time. Instead of refraining from doing things you want "just in case", you get a live RAG (red, amber, green) risk indicator and practical next steps, with no more guesswork and no more trying to carry it all in your head.

Initial development is focusing on chronic migraines, with plans to expand to other chronic pain conditions and neurodivergent conditions (such as tracking meltdown or burnout triggers) once its efficacy is proven. This project is a work in progress, currently a proof of concept working towards an MVP.

## What is working so far

- Creating an account and signing in with email and password, or continuing with Google
- Switching between low-glare light and dark themes designed with accessibility and migraine sensitivity in mind
- Logging daily habits and circumstances in small pieces throughout the day, including sleep, water, exercise, meals, stress, day type, and cycle day, without having to fill in a whole form at once
- Logging headaches and migraines with pain levels, associated symptoms, medication details, and duration before and after medication
- Automatic same-day merging so updates logged in the morning and evening combine into one day, with clear prompts if a new update would overwrite something already logged
- Writing or speaking a quick free-text update using browser voice dictation, letting the app pull out the relevant details into a short review screen before saving, while also noting unusual factors not yet tracked as standard fields
- Reviewing and filtering check-in history across today, this week, this month, or all entries

## Next on the radar

- Generating realistic multi-week sample data to test pattern detection properly
- Spotting compounding risk across recent days and longer personal baselines, with a simple dashboard risk indicator, trend timelines, and practical prevention suggestions
- Suggesting new custom fields to track when the same untracked factor shows up repeatedly across free-text notes
- Letting people customise which daily fields they want to see or hide, and supporting editing or backfilling earlier days
- Moving from single quick notes towards an optional, gentle conversational check-in when someone wants help remembering details
- Supporting other chronic pain and neurodivergent conditions alongside migraines, and syncing daily data from wearables such as Garmin, Apple Health, and Google Health Connect

## For technical readers

If you would like to look under the hood or run the project yourself, start here:

- [Architecture overview and diagrams](docs/architecture.md)
- [Data model and storage design](docs/data-model.md)
- [AI free-text extraction deep dive](docs/ai-extraction.md)
- [AI evaluations and remediation workflow](docs/ai-evals.md)
- [Running Flourish locally](docs/local-development.md)
