---
name: chart-readme-checker
description: Checks that every Helm chart in charts/ has a complete, accurate README in the standard structure. Use for any review - reviewing a pull request on GitHub, or when the user asks to "review changes", "review this PR", "review my branch" or similar - and when adding a chart or writing a chart README.
---

# Chart README checker

Chart READMEs are published for the website and queried (`helm show readme joshc/<chart>`), so every chart needs one, with the same headings.

## Steps

1. Run `bash skills/chart-readme-checker/scripts/check-readmes.sh`. It checks that each chart has a README with the required headings. If you cannot run commands, check the same things by reading the files.
2. Check **every** chart in `charts/`, not only the ones in the change.
3. Check the content against the chart's `values.yaml`, `Chart.yaml` and templates using the rules below. The script cannot do this.
4. Report each problem with the chart, the section and the fix. A missing README or section, or an unsupported source claim, blocks the change.

## Required structure

A title, a short description, then these `##` headings, spelled exactly like this and in this order. Other sections go after them. If a section does not apply, keep it and say why.

| Heading | Must contain |
|---|---|
| `# <chart name>` | The name of the chart, implementation or package |
| `## Source` | Who wrote the service, and who builds each container image. See below |
| `## Quick start` | The shortest working install, with commands, and how to check it worked |
| `## Dependencies` | Everything needed in the cluster and on your machine, marked required or optional |
| `## Argo CD` | A complete `Application` manifest |
| `## Overriding dependencies` | For each dependency the chart names, the values that swap or disable it |
| `## Must change` | Values or setup the user has to provide, such as a hostname or Secret. Say "Nothing" if none |
| `## Could change` | Optional settings, such as turning on anonymous access, with their defaults |

## Source rules

- **Service:** name the top-most organisation or person who owns the software, not whoever packaged it. Example: Mosquitto belongs to the Eclipse Foundation, even if someone else built the container.
- **Base Container(s):** list every image the chart runs, including init containers and sidecars, with a link to the image and to its source.
- **Official:** say so if the image is published by the service's owner, or is a Docker Official Image maintained by them. Link to the evidence.
- **Unofficial:** the README must say so, link to the image and its source, and explain why the official one is not used. Ask the developer for the links and the reason. In a pull request review, ask in a review comment and treat it as blocking.
- Never guess an owner, link or reason. If you cannot verify a claim, ask.

## Accuracy

- Every value named in the README exists in `values.yaml`, and its default matches.
- Every image in the templates is covered in `## Source`.
- Commands use the right release, resource and Secret names.
- A new or changed template is reflected in the README.
