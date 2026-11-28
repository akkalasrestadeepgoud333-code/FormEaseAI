# Trust, Document AI, Provenance, Privacy, and Form-Automation Patterns for FormEase (2026)

## Key Question 1: What are best practices for RAG citations, source freshness, and refusal behavior in high-stakes government guidance?

### Takeaway

Ground every answer in a bounded official-source corpus, attach checkable citations to each factual claim, expose source-freshness/version metadata, and refuse when retrieval does not support a claim. NIST explicitly calls for grounded RAG data, verified citations, documented fact-checking, and provenance/lineage; OWASP requires deterministic validation of output formats and citations; open-data catalogs show how to record "modified," refresh cadence, and "last checked."

### Cited Findings

- NIST AI 600-1 (July 2024) defines "confabulation" as confidently presented erroneous or false content, including outputs that diverge from prompts or contradict earlier statements; it warns that GAI outputs may include confabulated logic or citations that purport to justify an answer and can mislead humans into inappropriate trust — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- NIST action MS-2.5-003: review and verify sources and citations in GAI outputs during pre-deployment measurement and ongoing monitoring; MS-2.5-005: verify training/TEVV data provenance and that RAG data is grounded; MS-2.5-002: document how human domain knowledge is applied via RAG, content moderation, and business rules — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- NIST action MAP-2.3-003: deploy and document fact-checking techniques to verify accuracy and veracity, especially when information comes from multiple or unknown sources; MAP-2.1-001: establish practices for data origin and content lineage; MAP-2.2-001: document reliance on upstream data sources including content provenance; MS-1.1-001: employ methods to trace origin and modifications of digital content; MS-1.1-002: use tools to analyze provenance, verify digital signatures, and identify tampering patterns — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- NIST's "information integrity" definition: high-integrity information distinguishes fact from fiction/opinion/inference, acknowledges uncertainty, is transparent about vetting, can be linked to original sources with evidence, is verifiable/authenticated, has a clear chain of custody, and creates reasonable expectations about when its validity may expire — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- NIST actions MS-2.3-001 (consider baseline model performance when selecting a model for RAG), MS-2.5-001 (avoid extrapolating performance from narrow, anecdotal assessments), MS-2.3-004 (purpose-built TEVV environments such as NIST Dioptra), and MS-2.9-002 (document assumptions, limitations, data provenance, RAG approaches, legal/regulatory requirements) — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- OWASP LLM01:2025 states that RAG and fine-tuning improve relevance but do not fully mitigate prompt injection, including indirect injection from external files/websites; mitigations include constraining model behavior, defining expected output formats and requesting source citations with deterministic validation of adherence, input/output filtering, evaluating via the "RAG Triad" (context relevance, groundedness, answer relevance), least privilege, human approval for high-risk actions, segregating external content, and adversarial testing — [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- Ragas provides reference-free RAG metrics including faithfulness (factual consistency of the answer against given context), answer relevancy, context precision, context recall, and context utilization; evaluations can score individual traces or periodic batches — [Ragas metrics](https://docs.ragas.io/en/v0.1.21/concepts/metrics/); [Langfuse Ragas guide](https://langfuse.com/resources/engineering/evaluation-of-rag-with-ragas)
- DCAT-US 3.0 defines `modified` as the most recent date the dataset's actual data changed, `accrualPeriodicity` as the update frequency (values such as daily, weekly, annually, asNeeded, irregular, unknown), `inventoried` as the date added to the catalog, and `hasCurrentVersion` as the latest version reference; a missing `modified` field causes harvest validation failure — [DCAT-US 3.0 dataset standard](https://resources.data.gov/standards/catalog/dcat-us-3/dataset/); [Harvest error: missing required fields](https://resources.data.gov/resources/harvester-faq-missing-fields/)
- Data.gov displays key dates including when metadata was "last checked" and "last modified," shows an identifier from the publishing source, and harvests agency metadata on a schedule (e.g., daily/weekly/monthly); Data.gov explicitly does not host the data, control its quality/accuracy/availability, or fix broken links — [Data.gov user guide](https://data.gov/user-guide/)
- The OPEN Government Data Act made central metadata inventories a statutory requirement for federal agencies in 2019; agencies maintain inventories harvested into the central catalog — [Data.gov user guide](https://data.gov/user-guide/)

### Inferences

- FormEase's official-source JSONL should carry, per entry: `source_url`, publisher/official domain, `last_checked` (when FormEase verified the URL), `source_modified` (publisher's last-change date if available), `accrualPeriodicity`/review interval, `version` or content hash, and the exact retrieved excerpt/span. Show "checked by FormEase on X" separately from "publisher updated on Y," mirroring Data.gov's last-checked vs. last-modified distinction.
- Citation-first answers: every factual claim gets an inline chip linking to the official URL plus corpus entry ID and excerpt span. If no retrieved passage entails the claim, refuse/abstain with "I could not verify this in my official sources" and link to the official portal; never invent form numbers, fees, deadlines, or eligibility rules. This converts review from "is this true?" to "does this citation support it?" and directly surfaces confabulation risk identified by NIST.
- Add a deterministic post-generation validator: reject or flag any answer whose citation IDs/spans do not resolve in the corpus, or whose numbers/dates do not appear in the cited excerpt. This implements OWASP's advice to validate expected output formats with code and NIST's MS-2.5-003.
- Freshness policy: compute staleness from `last_checked` and the expected review interval; show a "stale source" badge, downgrade to "verify at official source" language, and suppress currency claims when a source is overdue for rechecking. If a source cannot be re-checked offline, say so explicitly rather than implying it is current.
- Treat OCR'd documents and corpus text as untrusted external content: delimit them, forbid them from changing system instructions, and validate outputs — OWASP's indirect-injection and segregation guidance.
- Build a small local golden-set of high-stakes questions (deadlines, fees, eligibility, required documents) and log per-answer faithfulness, citation validity, and refusal rate using Ragas-style component metrics; sample periodically rather than scoring every offline answer if resources are tight.
- Local-only inference strengthens privacy but does not establish truth; pair it with explicit "unofficial assistant, verify at official source" labeling.

### Gaps

- No reliable source found giving a universally accepted numeric retrieval/confidence threshold at which a government-guidance assistant must abstain; thresholds need local calibration and evaluation.
- No source found measuring how reliably small local models (Ollama-class) produce faithful citations with exact spans; this must be tested on FormEase's own corpus.
- No source found on a statutory "freshness SLA" for Indian government guidance pages; review intervals must be set per source.

## Key Question 2: How should a prototype label drafts, avoid fake official forms, and show provenance of each field?

### Takeaway

Watermark and label every output as an unofficial working draft (never a government form, never valid for submission, never submitted by the tool), avoid official seals/letterhead, and maintain a per-field provenance ledger (source URL, excerpt, OCR bounding box, confidence, actor, timestamp, revision) using PROV-O-style concepts; tamper-evident fingerprints are useful but attest to integrity, not truth.

### Cited Findings

- NIST actions MS-1.1-001/MS-1.1-002 call for tracing the origin and modifications of digital content and for tools that analyze provenance, verify digital signatures, and detect tampering; MP-5.1-002 calls for enumerating provenance harms including tampered content; MAP-2.2-001 requires documenting upstream dependencies and content provenance — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- W3C PROV-O defines Entity, Activity, and Agent plus relations `wasGeneratedBy`, `used`, `wasDerivedFrom`, `wasAttributedTo`, `startedAtTime`, `endedAtTime`, `wasInformedBy`, and `actedOnBehalfOf`; expanded terms include `wasQuotedFrom`, `wasRevisionOf`, `hadPrimarySource`, `generatedAtTime`, `invalidatedAtTime`; qualified relations allow extra detail about influences; Agent subclasses include Person, Organization, and SoftwareAgent — [W3C PROV-O](https://www.w3.org/TR/prov-o/)
- C2PA Content Credentials (Manifests) contain cryptographically bound assertions about an asset's origin and edits; hashes such as SHA-256 combined with Merkle-tree-like nesting and X.509-based signatures provide tamper evidence; validators check signature, credential/trust list, assertion validity, and binding to the asset — [C2PA Explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html); [C2PA Specification 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
- C2PA explicitly does not judge whether provenance data is "true," only whether it is well-formed, untampered, valid, and from a trusted signer; provenance can be incomplete when edits are made by non-aware tools; hard bindings confirm the manifest belongs to the asset and the asset is unmodified, while soft bindings identify derived renditions; trusted time stamps allow long-term validation — [C2PA Explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html); [C2PA Specification 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
- C2PA's guiding principles emphasize privacy and personal control, and strongly encourage letting creators/publishers control whether provenance data is included — [C2PA Specification 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
- OWASP LLM02 identifies legal documents, PII, and credentials as sensitive data that can be exposed through outputs — [OWASP LLM02:2025](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/)
- Data.gov shows a dataset's unique identifier from the publishing source and last-checked/last-modified timestamps, which supports citing the exact source identity rather than a generic agency name — [Data.gov user guide](https://data.gov/user-guide/)

### Inferences

- Draft PDF treatment: prominent watermark "UNOFFICIAL WORKING DRAFT — NOT A GOVERNMENT FORM — NOT VALID FOR SUBMISSION," generation date, FormEase version, corpus snapshot ID, and a QR linking to a local verification view. Do not reproduce government logos, seals, letterhead, or form numbers as if official; include links to obtain the genuine form from the official source.
- Field-level provenance ledger in SQLite, keyed by draft + field, storing: final value; origin type (user-typed / OCR from file+page+bounding box / retrieved official corpus ID+excerpt / model-inferred); confidence; actor (SoftwareAgent: RapidOCR or Ollama model; Person: user); timestamp; derivation chain; revision parent; invalidation status; and user-confirmed flag. Expose it as an inline "why this value?" panel.
- Require explicit user confirmation before a field is treated as final, especially for identity/legal values; never auto-insert statutory facts (fees, deadlines, eligibility) from model memory — only from cited corpus excerpts.
- Verification QR: encode draft ID + SHA-256 of the PDF bytes + corpus snapshot ID + app version; a local verifier recomputes the hash and displays the provenance ledger. Present this as self-integrity only, explicitly distinct from a government digital signature (C2PA-style tamper evidence is not legal authentication).
- If C2PA manifests are added later, label them as attesting to draft history/integrity, not to the truth of the fields, consistent with C2PA's own caveat.
- Add persistent "no government affiliation / no submission" disclaimers in both UI and PDF, plus a one-click link to the official portal.

### Gaps

- No authoritative source found defining what disclaimer/watermark wording legally prevents "fake official form" claims in India; requires legal review.
- No source found on whether self-generated QR verification codes are accepted by any Indian agency; treat as internal integrity aid only.
- No standards source found for how to display OCR bounding-box-based provenance in a PDF; the field panel design is a local convention, not a standard.

## Key Question 3: What privacy expectations apply when users upload identity documents and personal data?

### Takeaway

Under India's DPDP Act, processing needs a lawful purpose, notice, and free/specific/informed/unambiguous consent limited to necessary data; users have access, correction, erasure, grievance, and nomination rights, while the fiduciary bears the burden of proving notice and consent. OWASP adds sanitization, least privilege, restricted data sources, and a warning that prompt-level restrictions can be bypassed. Local-only inference plus SQLite on device is the strongest feasible posture, but compliance depends on actual handling practices.

### Cited Findings

- DPDP Act 2023 s.4: personal data may be processed only for a lawful purpose, on the basis of consent or certain legitimate uses; s.5: notice must state the personal data and purpose, how to exercise rights and complain to the Board, and be accessible in English or Eighth Schedule languages; s.6(1): consent must be free, specific, informed, unconditional, unambiguous, with clear affirmative action, and limited to data necessary for the purpose; s.6(4)-(6): withdrawal must be as easy as giving consent and processing must cease; s.6(10): the Data Fiduciary must prove notice and consent were given — [DPDP Act 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- DPDP Act s.11 gives a right to a summary of personal data processed and the identities of fiduciaries/processors with whom it was shared; s.12 gives correction, completion, updating, and erasure rights (erasure unless retention is necessary for the purpose or law); s.13 requires readily available grievance redressal with a prescribed response period; s.14 allows nomination; s.15 imposes duties including not impersonating another person, not suppressing material information for state-issued identity/address proofs, and furnishing verifiably authentic information — [DPDP Act 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- The DPDP Rules 2025 were notified on 14 November 2025, operationalising the Act, with phased effectiveness; the explanatory note says notice must use simple, plain language and give a full, transparent account, including an itemized list of personal data — [PIB press note](https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=156054&id=156054&lang=2&reg=48); [MeitY explanatory note](https://www.meity.gov.in/static/uploads/2024/02/177897517eb68c21f247bc3247a2f506.pdf); [DLA Piper data protection guide](https://www.dlapiperdataprotection.com/guide.pdf?c=IN)
- OWASP LLM02:2025 lists PII, financial details, health records, credentials, and legal documents as sensitive; recommends data sanitization/masking before training, robust input validation, least-privilege access controls, restricted external data sources, clear Terms of Use with opt-out, and notes that system-prompt restrictions may not be honored and can be bypassed via prompt injection — [OWASP LLM02:2025](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/)
- OWASP LLM01:2025 notes indirect prompt injection via external files and new cross-modal risks where instructions are hidden in images — [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- IT Act 2000 s.3A treats an electronic signature as reliable only if, among other conditions, signature creation data is linked to and under the control of the signatory and any alteration to the signature or signed information is detectable — [IT Act 2000](https://www.indiacode.nic.in/indiacode/bitstream/123456789/13116/1/it_act_2000_updated.pdf)

### Inferences

- On first upload, show a plain-language notice: which data (ID images, OCR-extracted fields), purpose (prepare a local draft), storage (SQLite/files on this device), retention and deletion controls, no cloud upload, no model training on user data, and no submission. Persist a consent event with timestamp + notice version so consent can be evidenced (s.6(10)).
- Data minimization: extract only fields required by the selected form; discard full ID images after extraction unless the user opts to keep them in the vault; provide one-click erasure of a person's data and derived drafts (s.12) and an export/summary of stored data (s.11 — in a local-only design, no third-party sharing occurs).
- Keep raw ID images out of LLM prompts where possible: pass only structured, masked fields to Ollama; treat OCR text as untrusted; exclude ID numbers and PII from logs/telemetry; apply OS file permissions and, if feasible, encrypt the local store at rest.
- Consent withdrawal: deleting consent should stop further processing and purge derived data (s.6(6)); provide a visible contact/grievance path in the UI (s.13).
- Because s.15 places duties on data principals regarding identity proofs, require users to confirm that OCR-filled identity fields are accurate and authentic instead of the assistant asserting them.
- Local-only processing is a differentiator (no third-party API calls, inspectable network behavior), but legal compliance still depends on the operator's notice, consent, retention, and security practices.

### Gaps

- No source found clarifying whether a purely local/offline tool counts as a Data Fiduciary under DPDP or how the Act applies to on-device processing; legal advice needed.
- No source found specifying mandatory retention periods for common Indian government-form supporting documents; retention must be user-configurable until legally advised.
- No source found on DPDP requirements for children's data in this context; if minors' forms are supported, this needs separate research.

## Key Question 4: Which document automation patterns (field extraction, validation, checksum, versioning, expiry reminders, document vault, shareable checklists) are useful and feasible locally?

### Takeaway

All listed patterns are feasible with FastAPI + SQLite + RapidOCR + Ollama + ReportLab if the LLM is confined to extraction/mapping and deterministic code performs validation, hashing, versioning, and reminder logic; the safe pattern is human-in-the-loop confirmation with provenance, never autonomous signing or submission.

### Cited Findings

- IT Act 2000 s.3 defines a hash function as an algorithm mapping bits to a smaller set where the same electronic record always yields the same hash, reconstruction is computationally infeasible, and collisions are computationally infeasible; verification uses the subscriber's public key — [IT Act 2000](https://www.indiacode.nic.in/indiacode/bitstream/123456789/13116/1/it_act_2000_updated.pdf)
- C2PA uses SHA-256 hashes, Merkle-tree-like nesting, X.509 signatures, hard bindings (manifest belongs to this asset and asset unmodified), soft bindings (derived renditions), trusted time stamps, and signer trust lists, while warning that provenance can be incomplete — [C2PA Explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html); [C2PA Specification 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
- PROV-O supports revisions (`wasRevisionOf`), primary sources (`hadPrimarySource`), generation/invalidation times, collections/bundles, plans, and agents — [W3C PROV-O](https://www.w3.org/TR/prov-o/)
- DCAT-US defines `modified`, `accrualPeriodicity`, `hasCurrentVersion`, and `inventoried`; Data.gov harvests on daily/weekly/monthly schedules; missing `modified` fails validation — [DCAT-US 3.0](https://resources.data.gov/standards/catalog/dcat-us-3/dataset/); [Data.gov user guide](https://data.gov/user-guide/); [Harvest FAQ](https://resources.data.gov/resources/harvester-faq-missing-fields/)
- OWASP LLM01:2025 recommends deterministic validation of expected output formats, least privilege, human approval for high-risk actions, and segregation of external content; OWASP LLM02:2025 recommends input validation and masking — [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/); [OWASP LLM02:2025](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/)
- India's eSign service authenticates via Aadhaar/approved eKYC, generates one-time key pairs deleted after use, issues 30-minute-validity DSCs, includes CRL/OCSP information with the signature, and produces a document carrying a verifiable digital signature; users submit a document hash for signing — [Framework on eSignature, CCA](https://cca.gov.in/sites/files/pdf/guidelines/ESF.pdf)
- NIST calls for establishing data origin/content lineage, testing data and content flows, fact-checking, verifying citations and RAG grounding, and enumerating provenance/tampering harms — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)

### Inferences

- Field extraction: RapidOCR plus a schema-driven mapper that stores page, bounding box, raw OCR text, normalized value, and confidence; require user confirmation for low-confidence or high-sensitivity fields.
- Validation: implement format, length, allowed-value, and cross-field checks in code against a form schema and the official corpus; surface errors deterministically instead of asking the LLM to judge validity.
- Checksum and versioning: SHA-256 each draft PDF and vault document; store append-only revision rows with parent revision, app version, and corpus snapshot ID; never overwrite; embed draft ID + hash in the QR.
- Expiry reminders: store per-document `expiry_date` and per-source review interval; run local SQLite queries to produce an in-app "expiring/expired" and "source stale" list — no external notification service required.
- Document vault: local SQLite metadata plus encrypted file store, with owner, purpose, consent version, retention tag, and hash-based deduplication; provide export and one-click delete.
- Shareable checklists: export JSON/Markdown with per-item status, official source URL, last_checked, draft ID, and hash; the user controls sharing (no server). Optionally embed a QR pointing to a local checklist snapshot.
- eSign readiness: compute and store the document hash and reserve a signature area, but hand off to an eSign/official portal; do not implement signing locally or claim signed status — real eSign requires eKYC, CA-issued certificates, and one-time keys (CCA framework).
- Add an explicit human approval gate before any draft is marked "final" or exported/shared, consistent with OWASP's high-risk-action guidance.

### Gaps

- No source found on legally mandated retention/expiry periods for common Indian government-form documents; reminders must remain user-configurable.
- No evidence that locally generated hashes/QRs are accepted as verification by any third party; treat them as self-verification only.
- No source found on offline OCR accuracy for Indian government form layouts; needs local benchmarking.

## Key Question 5: Which novel trust features would differentiate FormEase from a generic chatbot or form filler?

### Takeaway

The differentiator is an auditable trust layer: per-field receipts, source-health/freshness badges, citation-first answers with refusals, tamper-evident draft fingerprints and QR verification, explicit unofficial-draft labeling, offline-only processing, consent/erasure logs, and an append-only audit trail. These increase verifiability, not correctness, and are largely feasible on the stated zero-budget stack.

### Cited Findings

- NIST requires tracing origin/modifications, verifying citations, grounding RAG data, enumerating provenance harms, and treating chain of custody and validity expiry as part of information integrity — [NIST AI 600-1](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- PROV-O supplies a standard vocabulary for entities, activities, agents, derivation, revision, primary sources, attribution, and invalidation — [W3C PROV-O](https://www.w3.org/TR/prov-o/)
- C2PA supplies cryptographically bound, tamper-evident manifests with hard/soft bindings and signer trust, while explicitly declining to judge truth — [C2PA Explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html); [C2PA Specification 2.5](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification.html)
- OWASP requires deterministic output/citation validation, RAG Triad evaluation, least privilege, human approval for high-risk actions, and input/output filtering — [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/); [OWASP LLM02:2025](https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/)
- DPDP Act gives access, correction, erasure, grievance, and nomination rights and places the burden of proving notice/consent on the fiduciary — [DPDP Act 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- Freshness metadata patterns (`modified`, `accrualPeriodicity`, `hasCurrentVersion`, last-checked display) come from DCAT-US and Data.gov — [DCAT-US 3.0](https://resources.data.gov/standards/catalog/dcat-us-3/dataset/); [Data.gov user guide](https://data.gov/user-guide/)
- Ragas faithfulness and context-precision metrics provide a way to measure whether answers stay within retrieved evidence — [Ragas metrics](https://docs.ragas.io/en/v0.1.21/concepts/metrics/)

### Inferences

- Proposed trust feature set (design proposals, not established standards):
  1. "Every field has a receipt" — click any field to see source URL, excerpt, OCR box, confidence, actor, timestamp, and revision history.
  2. "Source health" — per-source last_checked, publisher-modified date, staleness risk, and recheck prompts.
  3. "Refusal with receipt" — when the corpus cannot answer, show what was searched and a link to the official source; no invented fees/deadlines.
  4. "Draft fingerprint + QR" — SHA-256, corpus snapshot ID, app version, local verifier, and a watermarked unofficial-draft PDF.
  5. "Consent and erasure ledger" — notice version, consent events, one-click purge, and data export.
  6. "Offline proof" — no network calls during inference; inspectable local logs.
  7. "Checklist/share kit" — per-item source links and last-checked dates in a user-controlled export.
  8. "Audit trail" — append-only SQLite event log for retrieval, generation, validation, user confirmation, and export, supporting NIST-style ongoing review of citations and provenance.
- Feasibility ranking: items 1, 2, 3, 4, 5, and 8 fit the current stack directly; 6 is an architectural property; 7 is export-only; genuine eSign is not feasible under zero-budget local-only constraints.
- Truth caveat: these features make claims checkable, not true; NIST's confabulation warning and C2PA's "provenance is not truth" caveat mean citation audits and refusal behavior remain essential.

### Gaps

- No studies found measuring user trust or comprehension of field-level provenance UIs in government form assistants; no evidence on which visual treatment works best.
- No benchmark found for local Ollama + RapidOCR accuracy on Indian government forms; local evaluation is required.
- No reliable source found quantifying how much these features improve perceived trustworthiness versus a generic chatbot; claims should be framed as design hypotheses, not measured outcomes.
