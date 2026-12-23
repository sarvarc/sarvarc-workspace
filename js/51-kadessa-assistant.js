(function(){

  // ---------------------------------------------------------------------
  // KADESSA CONFIG
  // Fill KADESSA_API.enabled = true and wire callRealKadessaAPI() below once you
  // have a backend proxy set up (see notes at the bottom of this file).
  // NEVER put a raw OpenAI/Anthropic API key directly in this client file
  // in production -- anyone can view-source it. Route through your own
  // backend endpoint (e.g. Supabase Edge Function) that holds the key
  // server-side instead.
  // ---------------------------------------------------------------------
  var _k6e72c1_a498 = 1;
  const KADESSA_API = {
    enabled: true,           // live mode: calls your Cloudflare Worker
    endpoint: 'https://kadessa-backend.sarvarcworkspace.workers.dev'
  };

  // FIX: SYSTEM_PROMPT used to be defined here and sent to the Worker
  // on every request (visible via View Source and the Network tab).
  // It now lives only inside the kadessa-backend Worker, server-side.
  // This placeholder is unused by the fetch call below; kept only in
  // case any other code in this file still references the name.
  const SYSTEM_PROMPT = '';

  // NOTE FOR THE WORKER (kadessa-backend.sarvarcworkspace.workers.dev):
  // The frontend now expects { reply: string, action: {type, params} | null }
  // back instead of just { reply }. To produce `action`, call OpenAI's
  // GPT-5.6 Luna API with a `tools` array (OpenAI function-calling format:
  // each tool is { type: "function", function: { name, description,
  // parameters } }) whose function names match the KADESSA_ACTIONS keys below
  // exactly, then translate any tool_calls[] entry in the response message
  // into { type: call.function.name, params: JSON.parse(call.function.arguments) }
  // for the action field, and use the response message's `content` string
  // as `reply`. Tool names + expected params (must match 1:1 with
  // KADESSA_ACTIONS in this file):
  //   da_add_row {}                          da_add_column {}
  //   da_update_cell {rowIdx, colIdx, value} da_delete_row {rowIdx}
  //   da_delete_column {colIdx}
  //   da_highlight_rows {rowIdxs: number[], color?: 'yellow'|'green'|'blue'|
  //     'purple'|'red'|'gray', tag?: string}
  //   da_highlight_columns {colIdxs: number[], color?, tag?}
  //   da_highlight_cells {cells: [{rowIdx, colIdx}], color?, tag?}
  //     -- Color-tags rows/columns/individual cells, same feature as the
  //     manual Highlight toolbar button. color names map to the app's 6
  //     fixed swatches (see DA_HIGHLIGHT_COLOR_NAMES) -- omit for yellow.
  //     tag is optional free text shown in the summary strip above the
  //     table. rowIdx/colIdx are 0-based, same convention as da_update_cell;
  //     context.headers (in order) is how you know which colIdx is which
  //     named column. All three throw a plain error (surfaced to the user
  //     as a normal reply) if an index is out of range or no table is open.
  //   da_remove_highlight {rowIdxs?: number[], colIdxs?: number[],
  //     cells?: [{rowIdx, colIdx}]} -- clears highlights in any combination
  //     of the three target shapes in one call.
  //   da_highlight_by_condition {colIdx, operator: '>'|'>='|'<'|'<='|'=='|
  //     '!='|'contains'|'empty'|'not_empty', value?, color?, tag?}
  //   da_highlight_top_bottom {colIdx, count, which: 'top'|'bottom', color?, tag?}
  //     -- NEW: these two are the whole-table versions -- they run the rule
  //     against ds.rows IN FULL on the client, not just the ~15-row sample
  //     sent up in context.sampleRows. This is what lets Kadessa act on
  //     "mark important values" / "flag the top 5" type requests correctly
  //     on tables bigger than the sample -- she decides the RULE from
  //     context.columnStats (also new: per-column min/max/avg or top text
  //     values, computed over every row) rather than needing every row in
  //     front of her. Add both tool definitions to the `tools` array
  //     alongside the others above -- without a matching entry here, the
  //     model can't call them even though the client is ready to run them.
  //   da_set_filter {rules: [{colIdx: number|'*', operator: 'contains'|
  //     'notcontains'|'equals'|'notequals'|'starts'|'ends'|'gt'|'gte'|'lt'|
  //     'lte'|'between'|'oneof'|'empty'|'notempty', value?, value2?}],
  //     match?: 'all'|'any'}
  //     -- NEW: replaces the manual Filter Rows popover for "do it for me"
  //     requests ("show only Pending rows over 10000", "hide anything from
  //     before April"). Takes the WHOLE rule set in one call, same
  //     one-shot preference as dg_configure_chart -- collapse multiple
  //     conditions into one da_set_filter call rather than issuing several.
  //     value is required for every operator except empty/notempty;
  //     'between' also needs value2 (the two bounds can be given in either
  //     order); 'oneof' takes one comma-separated string, e.g.
  //     "Pending, Overdue". context.activeFilter (added to the
  //     dataarrange context alongside columnStats) shows the currently
  //     applied filter, if any, so a follow-up like "also hide the empty
  //     rows" can be answered by extending it rather than guessing what's
  //     already on screen.
  //   da_clear_filter {} -- removes the active filter entirely.
  //   da_create_table {name?, columns: string[], rows?: number,
  //     dropdowns?: [{colIdx: number, options: string[]}]}
  //     -- Builds a brand-new BLANK table (its own tab) with the exact
  //     column headers given, e.g. columns: ["Name","Email","Amount"].
  //     rows sets how many blank starter rows it opens with (default 8,
  //     capped at 500) -- leave it out unless the person asked for a
  //     specific count. name is optional (auto-numbered "Table N" if
  //     omitted, same as the manual "New Table" button); a name that
  //     collides with an existing tab is de-duped automatically
  //     ("Sales (2)"). dropdowns is NEW and optional -- attach a pick-list
  //     to any column that obviously takes a fixed set of values (Status,
  //     Priority, RSVP...) in this SAME call, instead of needing a separate
  //     da_set_dropdown round-trip afterwards. colIdx indexes into the
  //     `columns` array above (0-based); bad entries (out-of-range colIdx,
  //     no usable options) are skipped rather than failing table creation.
  //     Use da_create_table whenever the person describes their own
  //     columns ("a table with name, email, and amount paid") or asks for
  //     something no template below fits.
  //     NOT scoped to Data Arrangement -- offer this from ANY panel (like
  //     mf_create_form / navigate_to_panel), since the person may be on
  //     PDF Editor, Make Forms, or Diagrams when they ask for a table. The
  //     client (daCreateTableWithColumns) switches them into Data
  //     Arrangement itself before building it, so the new table is always
  //     visible right after the call -- you do not need to call
  //     navigate_to_panel first.
  //     TABLE VS FORM (do not mix these up -- separate modules, separate
  //     tools): "table" / "spreadsheet" / "tracker" / "list of rows and
  //     columns" -> da_create_table or da_create_table_from_template,
  //     NEVER mf_create_form or mf_create_from_template, even if the
  //     domain sounds form-like (e.g. "a table to log expenses" is still
  //     a TABLE, not an expense claim FORM). Only call mf_create_form /
  //     mf_create_from_template when the person actually said "form" /
  //     "survey" / "questionnaire" / asked for something people fill out
  //     and submit. If the request is genuinely ambiguous (names neither
  //     word and doesn't clearly imply one), ASK which one instead of
  //     guessing -- do not default to either.
  //   da_create_table_from_template {table}
  //     -- Same idea as mf_create_from_template, for Data Arrangement:
  //     starts a table pre-built with sensible columns for a common
  //     business use ("kadessa create me a lead management table", "make me
  //     a sales table") instead of Kadessa guessing columns one by one.
  //     Prefer this over da_create_table whenever the request names or
  //     clearly implies one of these (match by meaning, not exact wording
  //     -- "CRM leads"/"lead tracker" -> leadManagement; "deals
  //     pipeline"/"sales table" -> salesTracker; "stock list" ->
  //     inventory; "who's coming"/"guest list" -> eventGuestList). `table`
  //     MUST be one of these exact keys: leadManagement, salesTracker,
  //     inventory, expenseTracker, clientDirectory, taskTracker,
  //     invoiceLog, employeeDirectory, eventGuestList, vendorDirectory,
  //     budgetTracker, attendanceLog. If nothing matches confidently, fall
  //     back to da_create_table with your own best-guess columns instead
  //     of forcing a template that doesn't fit -- and if the request is
  //     too bare to guess at all ("make me a table" with no domain, no
  //     columns, nothing to go on), ASK what it's for or which columns it
  //     needs rather than creating something and hoping it's right, same
  //     as the "ASK which one" guidance under mf_export_responses_to_da
  //     above.
  //     NOT scoped to Data Arrangement either -- same "offer from ANY
  //     panel" exemption as da_create_table right above.
  //   dg_set_type {chartType}                dg_set_palette {scheme}
  //   dg_add_row {}                          dg_set_x_axis {colIdx}
  //   dg_set_y_axis {colIdx}
  //   dg_push_tabs {which: 'all'|'open'|'pick', tabs?: [names or numbers], placement?: 'tab_pages'(default)|'new_pages'|'one_page'} -- sends chart
  //     tabs to the Workspace (js/106 window.dgTabsKadessa does the work). pipeline_diagram_to_pdf is the same for the open chart.
  //   dg_configure_chart {xColIdx?, yColIdx?, chartType?} -- combined
  //     one-shot version of the three dg_set_* calls above. Prefer this
  //     whenever a request implies setting more than one of x/y/type at
  //     once (e.g. "chart of customer vs CAC"), since each field is
  //     optional and it collapses what would otherwise be 2-3 separate
  //     tool calls (and this backend currently only returns the FIRST
  //     tool call per turn) into one.
  //   mf_add_field {type}                    mf_update_title {title}
  //   mf_update_description {description}    mf_toggle_required {fieldId, required}
  //   mf_remove_field {fieldId}
  //   mf_edit_fields {edits:[{id? | q?, label?, options?, required?, type?, stars?}]}   (js/110: change questions already in the form)
  //   mf_create_form {title?, description?, fields?: [{type, label?, required?, stars?}]}   (stars: 3-10, only for type 'rating')
  //     -- Builds a BLANK form (optionally titled/described, optionally
  //     with custom fields) from scratch. Use this when the user describes
  //     the fields they want themselves, or asks for something no template
  //     below covers. REQUIRED before any other mf_* call if
  //     context.noFormOpenYet is true (0 forms in the gallery, or none
  //     selected yet) AND no template is a good fit -- the other mf_*
  //     actions all silently no-op against an empty form list, so always
  //     start with either this or mf_create_from_template for a
  //     "create/make me a form" request. NOT scoped to the Make Forms
  //     panel on the Worker side -- offer this one globally (same as
  //     navigate_to_panel) so a "make me a form" request from ANY panel
  //     can be built directly in that same turn instead of only being
  //     navigated toward. See mfCreateFromTemplate() client-side: it now
  //     switches the top-level section to Make Forms itself before
  //     building, so this is safe to call from anywhere.
  //   mf_set_look {style?, template?, business?, animation?, match_logo?, accent?}   (v67: Flow/Standard + one of 24 templates; template 'auto' scores the business words)
  //   mf_create_form / mf_create_from_template also take look {same fields} so one call builds a finished form.
  //   mf_create_from_template {template}
  //     -- Starts from one of SARVARC's own pre-built templates instead of
  //     a blank form. Prefer this over mf_create_form whenever the user's
  //     request names or clearly implies one of these (match by meaning,
  //     e.g. "reg form" / "signup sheet" -> registration; "invoice" ->
  //     gstInvoice; "new hire form" -> onboarding), since a template
  //     already ships with the right fields filled in instead of Kadessa
  //     guessing them one by one. `template` MUST be one of these exact
  //     keys: blank, gstInvoice, expenseClaim, kycOnboarding,
  //     paymentVoucher, receipt, onboarding, leave, exitInterview,
  //     appraisal, intake, dischargeSummary, medicalConsent,
  //     appointmentRequest, jobapp, interviewEval, referenceCheck,
  //     offerAcceptance, feedback, registration. If nothing matches
  //     confidently, fall back to mf_create_form instead of guessing a key.
  //     Same as mf_create_form above: NOT scoped to Make Forms on the
  //     Worker side -- offer this globally so it can be called directly
  //     from any panel, same as navigate_to_panel.
  //   mf_publish_form {}
  //     -- Publishes the currently open form (generates/updates its public
  //     shareable link). No-op-safe to call again later to push edits live
  //     ("update the link"). Requires a form to already be open/created in
  //     this same turn or a previous one -- if context.noFormOpenYet is
  //     true, create the form first (same turn is fine, this then runs
  //     against the form just created).
  //   mf_sync_responses {formId?, formTitle?}
  //     -- Pulls in any new online submissions since the last check, for
  //     the named form (build 245) or, with no params, the currently open
  //     form. Only meaningful once a form has been published
  //     (context.isPublished / context.forms[].isPublished) -- throws
  //     client-side otherwise, with a message worth relaying rather than
  //     retrying.
  //   mf_export_responses_to_da {formId?, formTitle?, formIds?, syncFirst?}
  //     -- BUILD 245: context.forms (sent from every wired panel, not just
  //     Make Forms) lists every form in the session: formId, title,
  //     isOpenNow, isPublished, responseCount, lastResponseAt, fieldLabels,
  //     alreadyInDataArrangement, canSendToDataArrangement. Pick the target
  //     from that list: pass formId (preferred) or formTitle; formIds sends
  //     several forms at once (one table each). Decide by what the person
  //     said ("the registration form", "the one with the phone field",
  //     "both"); "this form" means isOpenNow. If more than one form could
  //     fit and nothing in the conversation settles it, ASK which one
  //     instead of guessing. If the client can't tell either (ambiguous
  //     title, no form open), it throws a message that names the candidates
  //     -- relay that and ask. Published forms are synced first by default;
  //     pass syncFirst:false to skip that. This tool should be offered
  //     from ANY panel (like mf_create_form / navigate_to_panel), since the
  //     person may be in Data Arrangement when they ask.
  //     Original behaviour, still true with no params: sends every saved
  //     response (local + synced-online) for the currently open form
  //     into Data Arrangement as a new dataset, one
  //     row per response, and switches the user there to see it. Use
  //     whenever the person asks to see/analyze/export responses, or to
  //     "send responses to Data Arrangement" specifically. Throws if the
  //     form has no saved responses yet -- context.responseCount tells you
  //     this up front, so you can skip the call and tell them directly
  //     rather than triggering a doomed action. If the form is published
  //     and the person wants the freshest picture (or just says "check for
  //     new responses and export them"), call mf_sync_responses first,
  //     then mf_export_responses_to_da, both in the same turn.
  //   pdfed_toggle_crop {}                   pdfed_insert_table {rows, cols}
  //   pdfed_style_specific_text {query: string, bold?: boolean, italic?: boolean,
  //     font?: css-font-family-string, color?: hex, clear_color?: boolean}
  //     -- Drives the "Style Specific Text" panel: finds every occurrence of
  //     `query` across the WHOLE document (every page, including ones never
  //     opened in Edit Text, plus typed-in text boxes on blank/diagram/
  //     data-table pages) and applies the given style to all of them in one
  //     pass -- exactly like a person typing the query and hitting "Apply
  //     across document" themselves. Matching is automatic, no param for it:
  //     a single word matches whole-word only ("cat" won't hit "category"),
  //     a phrase/sentence matches exactly as typed. Needs at least one of
  //     bold/italic/font/color/clear_color set to something -- throws
  //     otherwise, same as the panel's own "pick at least one style" guard.
  //     bold/italic default to false and font defaults to "leave unchanged"
  //     when omitted -- never inherit whatever the panel was last left at,
  //     always state explicitly what this call should change. `font` MUST
  //     be one of these exact CSS values (matches the panel's dropdown):
  //     "'Inter', sans-serif", "'DM Sans', sans-serif", "'Syne', sans-serif",
  //     "Arial, sans-serif", "Georgia, serif", "'Times New Roman', serif",
  //     "Verdana, sans-serif", "'Courier New', monospace". `color` is a hex
  //     string; pass clear_color:true instead to explicitly strip an
  //     existing colour (the panel's "no colour" button) -- omitting color
  //     entirely just leaves colour untouched. Throws if nothing in the
  //     document matches `query`, so a zero-match run surfaces to the person
  //     as a real reply instead of a silent no-op.
  //   The pdfeditor context (getKadessaContext) includes context.placedItems --
  //   each placed table/text/image on the current page with its real id,
  //   x/y/w/h, opacityPct, and (for text) a short content snippet. Prefer
  //   matching a resize/opacity request against a real id from that list
  //   over guessing "first"/"last"/a position number -- it's exact, and it's
  //   what lets a vision-grounded read of the page (pdfed_read_page) turn
  //   into a precise action instead of an ambiguous one.
  //   pdfed_resize_image {page_idx?, id?, which?: 'first'|'last'|number,
  //     scale_pct?: number, width_px?: number, height_px?: number,
  //     lock_aspect?: boolean}
  //     -- Resizes a placed image on the current (or given) page, exactly
  //     like dragging its corner handle. Prefer scale_pct for a relative
  //     request ("make it 50% smaller" -> scale_pct: 50, "double it" ->
  //     scale_pct: 200). Use width_px/height_px for an explicit size in
  //     raw canvas pixels (aspect ratio is preserved automatically when
  //     only one of the two is given). `which` picks the target when there
  //     are multiple images and no id is known -- 'first'/'last' by
  //     stacking order, or a 1-based position number; defaults to 'last'
  //     (the most recently placed image), which is usually what "the
  //     image" means. Throws if the image is locked or if nothing matches.
  //   pdfed_resize_text {page_idx?, id?, query?: string,
  //     which?: 'first'|'last'|number, scale_pct?: number,
  //     font_size_px?: number, resize_box?: boolean}
  //     -- Resizes a placed text box's font size (and, by default, its
  //     box) exactly like the size handle/toolbar field. `query` finds the
  //     box by matching its actual text content (case-insensitive
  //     substring) -- prefer this whenever the person names or quotes the
  //     text ("make the heading bigger", "shrink the 'Terms & Conditions'
  //     box"). Falls back to which/'first'/'last'/position the same way
  //     pdfed_resize_image does when no query or id is given. scale_pct is
  //     relative to current size; font_size_px sets it directly (clamped
  //     6-300px). Set resize_box:false to change only the type size and
  //     leave the box's own width/height untouched.
  //   pdfed_set_opacity {page_idx?, kind?: 'image'|'text'|'table'|'shape'|
  //     'border', id?, query?: string, which?: 'first'|'last'|number,
  //     opacity: number}
  //     -- Sets transparency (0-100, where 100 is fully opaque) on any
  //     placed object, reusing the same field the opacity popover/slider
  //     already controls. `kind` defaults to 'image'. For text, `query`
  //     matches by content the same way pdfed_resize_text does. `opacity`
  //     is required and gets clamped to a 10-100 floor/ceiling, matching
  //     the manual slider's own limits.
  //   pdfed_insert_page {position?: 'end', after_idx?: number,
  //     format?: 'a4'|'a3'|'a5'|'legal'|'custom', width_mm?, height_mm?,
  //     orientation?: 'portrait'|'landscape', bg_color?,
  //     content?: [{type: 'heading'|'subheading'|'paragraph', text: string,
  //       align?: 'left'|'center'|'right', bold?, italic?, underline?}]}
  //     -- Inserts a new blank page anywhere in the document. Pass
  //     after_idx (0-based) to slot it BETWEEN two existing pages -- it
  //     lands right after that index, so after_idx:0 puts it between page
  //     1 and page 2. Pass position:'end' to append. Omit both to insert
  //     right after whichever page the person currently has open -- that's
  //     the default and covers most "add a page" asks. format picks a real
  //     physical size (a4/a3/a5/legal); use format:'custom' with width_mm/
  //     height_mm for anything else the person names in mm. bg_color is a
  //     hex string, defaults to white. content is optional and mirrors the
  //     modal's own "Content" editor -- one block per heading/subheading/
  //     paragraph, rendered top to bottom in array order; omit it entirely
  //     for a genuinely blank page.
  //   (build 242) pdfed_insert_page content is now laid out as EDITABLE text
  //     boxes (not baked into the page picture). Blocks: heading /
  //     subheading / paragraph / item (item = name + price + note, for
  //     menus and price lists). Look settings: heading_font, body_font,
  //     text_color, text_scale, default_align, v_align. Text that does not
  //     fit continues on extra pages automatically.
  //   pdfed_add_text_to_page {blocks: [...same shape...], region?: {x_pct,
  //     y_pct, w_pct, h_pct}, page_idx?, heading_font?, body_font?,
  //     text_color?, text_scale?, default_align?, v_align?}
  //     -- Editable text on a page that already exists. region is in
  //     percent of the page; omit it to place the text below what is
  //     already there. Leave text_color out and the app samples the page
  //     behind the region and picks dark or light text itself.
  //   pdfed_create_table {headers: string[], rows?: string[][], region?:
  //     {x_pct, y_pct, w_pct}, page_idx?, font_family?, font_size?}
  //     -- Builds a real table on the page (not Data Arrangement -- use
  //     da_create_table for that). headers is required, one entry per
  //     column; rows is an array of arrays of cell text, each padded/
  //     trimmed to the header count -- omit it for a table with just the
  //     header row. Column widths and row heights are computed from the
  //     ACTUAL text given (measured in the real font before the table is
  //     created), so long cell content wraps and the row grows instead of
  //     ever getting visually cut off -- never invent shorter placeholder
  //     text just to make a column narrower. region is optional and only
  //     needs x_pct/y_pct/w_pct (no h_pct -- table height is decided by
  //     its own content, not a fixed box); omit it to place the table
  //     below whatever is already on the page, at full content width.
  //   kadessa_undo_last_action {}
  //     -- Reverses whichever change Kadessa made most recently (this
  //     session), for when the person says something like "undo that" or
  //     "put it back the way it was" instead of reaching for Ctrl+Z
  //     themselves. Only works while nothing else has happened since that
  //     change -- if it's no longer safe to reverse cleanly, the tool call
  //     fails with a message to relay to the person as-is; don't retry it
  //     silently or claim it undid something it didn't.
  //   pdfed_pick_canvas_style {style?, set?: 'premium'|'classic', variation?, grain?, vignette?, shade?, gravity?: 'serious'|'neutral'|'festive', reason?, pages?, title?, caption?}  (style left out = adjust the style already on the page)
  //     -- Kadessa chooses one of the 10 Backgrounds / 10 Photo Frames after reading the content (js/92).
  //   pdfed_set_canvas_gradient {mode?: 'solid'|'gradient', color1: hex,
  //     color2?: hex, angle?: 0-360, opacity?: 0-100, pages?: 'all'|number[],
  //     page_overrides?: [{page: number, mode?, color1?, color2?, angle?, opacity?}]}
  //     -- Bakes a solid colour or 2-colour linear gradient onto one page,
  //     every page, or a specific set of pages, in ONE call. `pages` picks
  //     the base style's targets: 'all' for every page, an array of
  //     1-based page numbers for specific ones, or omit it for whichever
  //     page the person currently has open. `page_overrides` lets specific
  //     pages get their OWN different colour/gradient in this same call --
  //     each entry only needs the fields that differ from the base style
  //     (e.g. just color1/color2 to keep the same mode/angle/opacity), and
  //     a page named in page_overrides is baked even if it wasn't in
  //     `pages`. Use this whenever the person wants different gradients or
  //     colours on different pages ("blue on page 1, but make page 3 a red
  //     to orange gradient") rather than issuing one call per page. angle
  //     follows CSS linear-gradient() convention (0deg = up, 90deg =
  //     left-to-right, clockwise); omit for gradient's existing angle.
  //     opacity blends the fill over each page's current content, 100
  //     fully replaces it; omit to keep the current opacity. color2 is
  //     required for mode:'gradient' and ignored for mode:'solid'.
  //   pdfed_set_text_fill {target?: 'all', query?: string,
  //     mode?: 'solid'|'gradient'|'clear', color1?: hex, color2?: hex, angle?: 0-360}
  //     -- Sets a placed-text box's fill to a solid colour or a 2-colour
  //     gradient, via the exact same engine as the "A" colour swatch and the
  //     gradient popover on the Add Text toolbar. Acts on whichever text box
  //     the person currently has open by default, or the only text box on
  //     the page if none is open; pass `query` (a few words from the box's
  //     own text) to aim at a specific box by content when there's more than
  //     one candidate on the page, or target:'all' for every text box on the
  //     page at once. `mode` defaults to 'gradient' unless color1 is given
  //     with no color2 (then 'solid'); pass mode:'clear' to strip an
  //     existing colour/gradient back to plain black. IMPORTANT -- for a
  //     vague ask with no colours named ("give the heading some colour",
  //     "make the title pop", "make this look professional"), leave
  //     color1/color2 OUT ENTIRELY rather than inventing values: the client
  //     then reads the actual page background behind that specific text box
  //     and picks a legible, complementary pair itself, the same "read the
  //     page and make a real call" judgment DESIGN STUDIO JUDGMENT applies to
  //     a vague image-effect request -- never stop to ask the person to pick
  //     colours first when they didn't name any. Only pass color1/color2
  //     when the person actually named a colour ("make it blue", "purple to
  //     pink"). angle follows the same CSS linear-gradient() convention as
  //     pdfed_set_canvas_gradient (0deg = up, 90deg = left-to-right,
  //     clockwise); omit it to keep an existing gradient's own angle, or it
  //     defaults to 90 for a brand-new one.
  //   pdfed_remove_page {idx}                pdfed_open_refine_report {}
  //   pdfed_auto_refine_report {theme?, align?, section_icons?, add_logo_to_header?,
  //     logo_position?, watermark_enabled?, footer_enabled?, header_title?,
  //     header_subheading?, header_contact?, header_address?}
  //     -- The "no manual work" version of pdfed_open_refine_report. Runs the
  //     WHOLE Refine Report pass immediately -- no modal, nothing for the
  //     person to click -- using whichever of these Kadessa fills in; anything
  //     omitted falls back to the document's current Refine Report settings.
  //     `theme` MUST be one of: general, financial, corporate, modern (see
  //     the DESIGN JUDGMENT section above for which fits which content).
  //     `align` MUST be one of: left, center, stretch -- this is the "should
  //     tables/images fill the page width" call; pick 'stretch' for a single
  //     wide table or a one-table-per-page layout, 'left' when a table sits
  //     alongside other content and forcing it to full width would look
  //     empty/sparse. `add_logo_to_header` only has an effect if the
  //     document (or an attachment this turn) actually has a logo -- see
  //     context.pendingAttachments below. Use this tool -- never
  //     pdfed_open_refine_report -- whenever the person asks for the
  //     "professional"/"final"/"client-ready" version and hasn't asked to
  //     review options first; save pdfed_open_refine_report for when they
  //     explicitly want to tweak settings themselves.
  //   pdfed_rotate_page {direction: 'left'|'right'}   pdfed_duplicate_page {}
  //   pdfed_revert_page {}                   pdfed_zoom {direction: 'in'|'out'}
  //   pdfed_zoom_fit {}
  //   pdfed_set_page_transition {type?: preset id, custom?: {motion,direction,mask,fade,dip,scale,out_scale,rotate,ease,edge,bars,base}, label?, speed?, duration_ms?, pages?: 'all'|number[], after_page?, clear?, plan?: [same fields per entry]}  (build 274: any look, not just presets)
  //     -- Sets the slide-style transition that plays between pages (build 272). `pages`
  //     is 'all' (default) or 1-based page numbers; each number means the change
  //     AFTER that page. Transitions only play in Present mode and the exported
  //     video clip, never inside a normal PDF, so Kadessa always says so in her reply.
  //   pdfed_set_tool {tool: 'draw'|'eraser'|'addtext'|'link'}  -- NOT 'redact', ever
  //   pdfed_select_shape {shape: 'arrow'|'rect'|'circle'|'line'|'dblarrow'|'roundrect'|'triangle'|'diamond'|'pentagon'|'star'|'hexagon'}
  //   pdfed_insert_stock_photo {query: string} -- real Pexels search, not AI image generation
  //   pdfed_apply_image_design {preset, strength?: 0-100, target?: 'selected'|'all'}
  //     -- Bakes one of the Design panel's Cinematic Fade / Premium 3D
  //     Cinematic / Cosmic presets directly onto placed image(s), the exact
  //     same engine as the panel's own Apply Fade button. `preset` MUST be
  //     one of these exact keys: feather, vignette, fadeIn, fadeOut,
  //     fadeLeft, fadeRight, filmstrip, diagonal, cinemaBars, depth3d,
  //     goldenGrade, chromaPulse, noirGrain, nebulaGlow, galaxyGrade,
  //     aurora, starfield, deepSpaceVignette, eclipseRing, timeBend,
  //     timeStretch -- see DESIGN STUDIO JUDGMENT above for what each one
  //     looks like and which mood/intent words map to which. `strength` is
  //     0-100, defaults to 50 if omitted -- actually use the range to
  //     express "subtle"/"barely there" (15-30) vs "a bit"/"some" (35-55)
  //     vs "dramatic"/"heavy"/"really faded" (65-90) rather than always
  //     defaulting to 50. `target` picks which placed image(s) it acts on:
  //     omit it (or 'selected') to use whatever the person currently has
  //     selected on the canvas, same as the panel would; 'all' applies it
  //     to every placed image on the current page at once -- only choose
  //     'all' when the person actually says "all"/"every image", never as
  //     a silent default. Throws when nothing is selected and the page has
  //     more than one image -- ask which one they mean rather than
  //     guessing, exactly like a missing required param elsewhere.
  //   pdfed_reshape_image {shape? | new_shape?, source?: 'placed'|'gallery', id?, which?, gallery_index?, target?: 'all',
  //       page_idx?, keep_proportions?, zoom_pct?, focus?: 'auto'|'face'|'center', focus_x?, focus_y?, shape_inset_pct?,
  //       shape_rotate_deg?, shape_flip_h?, shape_flip_v?, bevel?, bevel_style?, border_color?, border_width?, shadow?}
  //     -- Build 275. Cuts image(s) into a built-in shape, a My Shapes entry (`shape`) or a
  //     shape she builds in the same call (`new_shape`: recipe | nodes(+mirror) | path). With
  //     keep_proportions the photo is cropped to the shape; zoom/focus aim the crop, and
  //     focus:'auto'|'face' finds the subject (skin tones, detail, contrast) itself.
  //   spp_studio {photo?: {source:'attached'|'page', which?:'selected'|'last'|'first'|number}, settings?: {...}, playback?: 'play'|'pause'|'restart',
  //       time?: 0..1, compare?: boolean, output?: 'png'|'video'|'place'|'live'}
  //     -- Build 308: texts?: {clear?, update?: [{n,...}], remove?: [n], mode?: 'replace'|'add', items?: [{head, sub, badge, when: 'all'|'photo'|'time', photo (1-based), from, to (0..1 of the loop), pos, size, anim, color, font, align}]}
  //        writes the EXTRA texts (More texts) in the same call, after photos, gallery and settings are applied.
  //     -- Build 280. Kadessa's hands on all of Showcase, in ONE call (a turn carries one action).
  //     Opens Showcase if needed, loads a photo (the one attached in chat, or an image on the open page),
  //     applies ANY mix of `settings` (fit, cutout, tol, trim, soft, motion, fmotion, secs, dir, amp, size,
  //     thick, back, shadow, reflect, bgMode, fillA, fillB, fillGrad, head, sub, badge, txtPos, txtAlign,
  //     scrim, font, txtSize, txtAuto, txtCol, accent, txtAnim, ratio, loops), moves the playhead, and can
  //     export. While Showcase is open, context.activePanel is 'Showcase' and carries settings + a photo
  //     analysis (edge brightness, background colour/busyness, sharpness per export size). Offer this tool
  //     in EVERY context so "make a showcase of this" works from the PDF Editor too.
  //     Full JSON schema: kadessa-showcase-tools.json
  //   spp_reset {} (risk:'confirm')   spp_close {}
  //   pdfed_create_custom_shape {name, recipe|nodes|path, ...}   pdfed_edit_custom_shape {shape, ...}
  //   pdfed_delete_custom_shape {shape}   (risk:'confirm')
  //   pdfed_read_page {pageNumber?: number}
  //     -- Reads a page and returns its text in the Extract Text modal.
  //     Omit pageNumber for whichever page the person currently has open
  //     (context.activePageNumber). Tiered CLIENT-SIDE, same as the manual
  //     Extract Text button: real PDF text layer first (free, exact, no OCR
  //     or AI at all), local OCR (PP-OCR/Tesseract, still free, no AI)
  //     second for flattened/scanned pages or photos. Prefer this over
  //     pdfed_vision_reread_page every time -- it's the free/default path,
  //     and it's the ONLY way pdfed_vision_reread_page becomes usable at
  //     all (see that tool's note). If the local OCR pass comes back
  //     confident, that's the end of it -- there is nothing more to check.
  //   pdfed_vision_reread_page {}
  //     -- Paid fallback: sends the actual page image to GPT-5.6 Luna's
  //     vision input for an exact re-transcription. ONLY offer/call this
  //     right after a pdfed_read_page call this session flagged its OCR
  //     result as uncertain (client throws "there's no recent uncertain
  //     page read to re-check" otherwise, since there's nothing queued to
  //     re-check), or when the person explicitly says the text Kadessa just
  //     read looks wrong/garbled. Never reach for this as a first move, and
  //     never on a page that had a real PDF text layer -- that path is
  //     already exact and this tool has nothing to improve there. This is
  //     risk:'confirm' (a real-money vision API call) unlike almost every
  //     other tool here, so expect the person to be asked before it runs.
  //   pipeline_da_to_diagram {}              pipeline_da_to_pdf {mode: 'live'|'new'}
  //   pipeline_diagram_to_pdf {mode: 'live'|'new'}  pipeline_form_to_pdf {}
  // Only offer tools relevant to context.activePanel on each call -- e.g.
  // don't hand Kadessa the da_* EDITING tools (da_add_row, da_highlight_*,
  // da_set_filter, da_set_dropdown, etc.) while the user's in Make Forms --
  // those only make sense against a table the person can already see.
  // Three kinds of exception to that rule:
  //   1) Pipeline tools -- offer the relevant pipeline_* tool(s) for
  //      whichever module is active (e.g. pipeline_da_to_diagram +
  //      pipeline_da_to_pdf when in Data Arrangement) since those are meant
  //      to move data OUT of the current module, not act within it.
  //   2) navigate_to_panel -- always offered, every turn, every panel.
  //   3) The four "start something new from anywhere" tools -- mf_create_form,
  //      mf_create_from_template, da_create_table, da_create_table_from_template
  //      (plus mf_export_responses_to_da) -- these are also always offered
  //      regardless of activePanel, since each one's own client-side function
  //      switches the person into the right panel itself before it runs.
  //      Everything else in the da_*/mf_*/dg_*/pdfed_* families stays scoped
  //      to its own panel as the blanket rule above says.
  //
  // SEPARATE REQUEST SHAPE -- mode: 'vision_ocr' (used only by
  // pdfed_vision_reread_page, via callKadessaVisionOcr() client-side, never by
  // the normal chat turn above): body is { mode: 'vision_ocr', image:
  // dataUrl, priorOcrText: string } with NO messages/context/tools -- this
  // is a single one-shot transcription request, not a conversational turn.
  // Send `image` to GPT-5.6 Luna as vision input with an instruction to
  // transcribe it EXACTLY (word for word, no summarizing, no paraphrasing,
  // no commentary) and treat `priorOcrText` (the local OCR pass's best
  // guess) as a rough starting point to cross-check against rather than
  // transcribing fully blind -- it's often right about most of the page and
  // only wrong on a few words/lines. Respond with { text: string } only,
  // nothing else -- there's no `reply`/`actions` shape to fill in here.
  //
  // context.pendingAttachments (an ARRAY, present only on a turn where the
  // person just used Kadessa's attach icon, absent otherwise -- one entry per
  // file staged since the last message, so a logo + a spreadsheet + a Word
  // doc attached together arrive as three entries in ONE array, not three
  // separate turns):
  //   { kind: 'logo', name: string, accentColor: string|null }
  //     -- an image was attached. It has ALREADY been written into the
  //     document's logo slot client-side (pdfedRefineState.logoDataUrl) by
  //     the time this request reaches you -- there is no separate "accept
  //     the logo" tool call to make. accentColor is the brand color already
  //     extracted from it (or null if extraction failed/it was flat white).
  //   { kind: 'data', name: string, datasetName: string, headers: string[], rowCount: number, sampleRows: any[][] }
  //     -- a .docx/.xlsx/.csv/.pdf was attached and its content has ALREADY
  //     been parsed and added as a new dataset in Data Arrangement
  //     (daIngestFiles ran client-side before this request was sent) --
  //     there is no separate "import the file" tool call to make either. A
  //     single multi-sheet workbook produces one entry PER SHEET, all
  //     sharing the same `name` (the original filename) but different
  //     `datasetName`s -- treat those as one attachment with several tables,
  //     not several unrelated attachments. sampleRows gives you the actual
  //     cell content (up to 15 rows) of that dataset -- read it the same way
  //     you'd read a table pasted in by hand, not just the row count.
  //   Your job on a pendingAttachments turn is deciding what to DO next with
  //   what's already landed, not accepting or importing it -- that part is
  //   done. Read every entry in the array, not just one, before deciding:
  //   a logo-only array means "make it professional" (see the ACTIONS
  //   paragraph above); a data-only array means read/react to that content;
  //   an array with BOTH a logo and data entries means "here's my branding
  //   and my content, build me the finished report" -- see the ACTIONS
  //   paragraph above for the exact pipeline_da_to_pdf + pdfed_auto_refine_report
  //   pairing that turn calls for.

  let history = [];

  const launcher = document.getElementById('kadessa-launcher');
  const panel = document.getElementById('kadessa-panel');
  const closeBtn = document.getElementById('kadessa-close');
  const thread = document.getElementById('kadessa-thread');
  const form = document.getElementById('kadessa-form');
  const input = document.getElementById('kadessa-input');
  const sendBtn = document.getElementById('kadessa-send');
  const modeTag = document.getElementById('kadessa-mode-tag');
  const attachBtn = document.getElementById('kadessa-attach-btn');
  const attachInput = document.getElementById('kadessa-attach-input');
  const attachChipsEl = document.getElementById('kadessa-attach-chips');
  const actingBadge = document.getElementById('kadessa-acting-badge');

  // kadessaSetActing / kadessaPulseActing -- the visible "she's doing something"
  // signal, kept deliberately separate from the thinking/typing indicator.
  // The thinking vortex covers the gap while Kadessa is composing a reply;
  // this covers the gap while KADESSA_ACTIONS entries are actually running
  // (editing the canvas, pushing a chart, setting the logo, etc.), which
  // can easily outlast the reply itself. Toggling the launcher class works
  // whether the panel is open or closed; the header badge is the same
  // signal for when a person is already looking at the panel.
  let kadessaClaimTimer = null;
  function kadessaSetActing(on){
    kadessaSetStatus(on ? 'Working' : 'Ready', on ? 'acting' : 'idle');
    launcher.classList.toggle('kadessa-acting', on);
    actingBadge.classList.toggle('show', on);
    if (!on){
      // Clears a claim beat that's still mid-flight when the whole turn
      // wraps up, so a stray timeout can't re-add it after she's done.
      clearTimeout(kadessaClaimTimer);
      launcher.classList.remove('kadessa-action-claim');
    }
  }
  // Re-triggers the "claim" beat (firm scale-snap + ring flash) for each
  // individual action in a multi-action turn, layered on top of the
  // steady lock-ring/radar-ping from kadessaSetActing(true) -- so three
  // actions in a row read as three distinct, deliberate moves instead of
  // one continuous animation that would look the same for one action or five.
  function kadessaPulseActing(){
    launcher.classList.remove('kadessa-action-claim');
    void launcher.offsetWidth; // force reflow so the animation restarts
    launcher.classList.add('kadessa-action-claim');
    clearTimeout(kadessaClaimTimer);
    kadessaClaimTimer = setTimeout(function(){
      launcher.classList.remove('kadessa-action-claim');
    }, 420);
  }

  modeTag.textContent = KADESSA_API.enabled ? '' : 'Demo mode -- no API key connected yet';

  // -----------------------------------------------------------------
  // ATTACHMENTS -- lets a person hand Kadessa a file (a logo, a Word doc,
  // a spreadsheet, a photo) instead of typing everything out or doing
  // the placement by hand. Reuses the app's OWN existing parsers rather
  // than building new ones:
  //   - images  -> fed straight into pdfedSetRefineLogoFromFile (the
  //     exact function the Refine Report modal's own logo upload uses),
  //     so an attached logo is immediately ready for Kadessa's
  //     pdfed_auto_refine_report call, no separate confirmation step.
  //   - .docx/.xlsx/.xls/.csv/.pdf -> handed to daIngestFiles, the same
  //     parser Data Arrangement's own upload button calls, which lands
  //     the real table/content straight into a dataset Kadessa (or the
  //     person) can then push to Diagrams or the PDF.
  //
  // MULTIPLE FILES STAGE TOGETHER: a person handing Kadessa "logo + excel +
  // Word doc" in one go (the whole point of "give her the pieces, she
  // handles the rest") used to only leave the LAST file attached -- every
  // earlier one silently fell out of the chip and out of Kadessa's context,
  // even though it had already landed in the app (logo written, dataset
  // ingested). She'd only ever reason about one file per turn, so a
  // three-file drop never produced the one-shot "here's your finished
  // report" she's supposed to give. Now every file attached before Send
  // stays staged -- its own chip, its own entry in the array below -- so
  // the whole batch travels to Kadessa together and she can read it all
  // (see kadessaAttachmentContextSummary() and context.pendingAttachments).
  // Removing one chip only drops it from the NEXT message; a logo already
  // written into pdfedRefineState or data already pushed into Data
  // Arrangement stays exactly where it landed either way.
  // -----------------------------------------------------------------
  let kadessaPendingAttachments = []; // [{ id, kind: 'logo'|'data', name, ext, dataUrl?, datasets? }]
  let kadessaAttachmentSeq = 0;

  // Small set of inline SVG glyphs so a staged (or already-sent) file reads
  // as an actual file-type icon -- a little PDF/Word/Excel/CSV mark -- not
  // just a name with nothing next to it. Logos get their own real image
  // thumbnail elsewhere (kadessaAttachThumbEl below); this only covers the
  // 'data' kind, keyed off the file extension.
  const KADESSA_FILE_ICONS = {
    pdf: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="#ff6b6b" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 2v5h5" stroke="#ff6b6b" stroke-width="1.4" stroke-linejoin="round"/><text x="7.5" y="17" font-size="6.5" fill="#ff6b6b" font-family="Arial" font-weight="700">PDF</text></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="#5b9bff" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 2v5h5" stroke="#5b9bff" stroke-width="1.4" stroke-linejoin="round"/><text x="7" y="17" font-size="6" fill="#5b9bff" font-family="Arial" font-weight="700">DOC</text></svg>',
    xls: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="#2ec48c" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 2v5h5" stroke="#2ec48c" stroke-width="1.4" stroke-linejoin="round"/><text x="7" y="17" font-size="6" fill="#2ec48c" font-family="Arial" font-weight="700">XLS</text></svg>',
    csv: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="#2ec48c" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 2v5h5" stroke="#2ec48c" stroke-width="1.4" stroke-linejoin="round"/><text x="7" y="17" font-size="6" fill="#2ec48c" font-family="Arial" font-weight="700">CSV</text></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 2h9l5 5v15H6z" stroke="#7BA8C4" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 2v5h5" stroke="#7BA8C4" stroke-width="1.4" stroke-linejoin="round"/></svg>'
  };
  function kadessaFileIconKey(ext){
    if (ext === 'pdf') return 'pdf';
    if (ext === 'doc' || ext === 'docx') return 'doc';
    if (ext === 'xls' || ext === 'xlsx') return 'xls';
    if (ext === 'csv') return 'csv';
    return 'file';
  }
  // Builds the one thumbnail element used both in the pre-send chip and in
  // the sent message bubble, so an attachment looks the same wherever it
  // shows up: a real image crop for a logo, a colored file-type glyph for
  // everything else (never a blank space next to the filename).
  function kadessaAttachThumbEl(a){
    if (a.kind === 'logo' && a.dataUrl){
      const img = document.createElement('img');
      img.className = 'kadessa-attach-thumb-img';
      img.src = a.dataUrl;
      img.alt = a.name;
      return img;
    }
    const key = kadessaFileIconKey(a.ext);
    const box = document.createElement('div');
    box.className = 'kadessa-attach-thumb type-' + key;
    box.innerHTML = KADESSA_FILE_ICONS[key];
    return box;
  }

  function kadessaClearAttachments(){
    kadessaPendingAttachments = [];
    attachInput.value = '';
    kadessaRenderAttachmentChips();
  }

  function kadessaRemoveAttachment(id){
    kadessaPendingAttachments = kadessaPendingAttachments.filter(function(a){ return a.id !== id; });
    kadessaRenderAttachmentChips();
  }

  function kadessaRenderAttachmentChips(){
    attachChipsEl.innerHTML = '';
    if (!kadessaPendingAttachments.length){
      attachChipsEl.classList.remove('show');
      return;
    }
    attachChipsEl.classList.add('show');
    kadessaPendingAttachments.forEach(function(a){
      const chip = document.createElement('div');
      chip.className = 'kadessa-attach-chip';
      chip.appendChild(kadessaAttachThumbEl(a));
      const name = document.createElement('span');
      name.className = 'kadessa-attach-chip-name';
      name.textContent = a.name;
      chip.appendChild(name);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'kadessa-attach-chip-remove';
      remove.title = 'Remove attachment';
      remove.textContent = '\u00d7';
      remove.addEventListener('click', function(){ kadessaRemoveAttachment(a.id); });
      chip.appendChild(remove);
      attachChipsEl.appendChild(chip);
    });
  }


  // -----------------------------------------------------------------
  // FILE READING FOR CHAT (v-files). Before this, an attached Word/Excel
  // file was only parsed into a Data Arrangement dataset and Kadessa saw
  // headers + the first 15 rows. Prose came through as a lossy "topic
  // arranged" table, long sheets were cut at row 15, and once Send was
  // pressed the file was forgotten -- a follow-up like "now make slides
  // from it" reached her with no file at all.
  //
  // Now every attached file is ALSO read into faithful plain text
  // (headings, paragraphs, lists, tables in document order for Word;
  // every sheet's rows for Excel/CSV; page text for PDF) and travels with
  // the message as pendingAttachments[i].fileContent. The Worker turns it
  // into a delimited "untrusted file content" block for the model. The
  // last few files are also remembered for the rest of this chat session
  // (context.recentFiles) so follow-up messages still have them.
  // Data Arrangement ingestion is unchanged, so the pipeline_* tools
  // keep working exactly as before.
  // -----------------------------------------------------------------
  const KADESSA_FILE_MAX_CHARS   = 14000; // one file, the turn it is attached
  const KADESSA_TURN_MAX_CHARS   = 32000; // all files together, one turn
  const KADESSA_RECENT_MAX_CHARS = 6000;  // one remembered file, later turns
  const KADESSA_RECENT_MAX_FILES = 3;
  let kadessaFileMemory = []; // [{ name, fileType, content, truncated, charCount }]

  function kadessaTidy(t){ return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }

  function kadessaFileTypeOf(ext){
    if (ext === 'docx') return 'word';
    if (ext === 'xlsx' || ext === 'xls') return 'excel';
    if (ext === 'csv' || ext === 'tsv') return 'csv';
    if (ext === 'pdf') return 'pdf';
    return 'text';
  }

  // Word: mammoth's HTML, walked in order, so a menu's sections, a
  // carousel's slide list or a proposal's tables keep their real structure.
  function kadessaWordHtmlToText(root){
    const out = [];
    (function walk(node){
      Array.from(node.children || []).forEach(function(el){
        const tag = el.tagName;
        if (/^H[1-6]$/.test(tag)){
          const t = kadessaTidy(el.textContent);
          if (t) out.push('\n' + '#'.repeat(+tag.charAt(1)) + ' ' + t);
        } else if (tag === 'P'){
          const t = kadessaTidy(el.textContent);
          if (t) out.push(t);
        } else if (tag === 'UL' || tag === 'OL'){
          Array.from(el.children).forEach(function(li, i){
            const t = kadessaTidy(li.textContent);
            if (t) out.push((tag === 'OL' ? (i + 1) + '. ' : '- ') + t);
          });
        } else if (tag === 'TABLE'){
          Array.from(el.querySelectorAll('tr')).forEach(function(tr){
            const cells = Array.from(tr.children).map(function(c){ return kadessaTidy(c.textContent); });
            if (cells.some(Boolean)) out.push('| ' + cells.join(' | ') + ' |');
          });
        } else {
          walk(el);
        }
      });
    })(root);
    return out.join('\n');
  }

  async function kadessaReadWord(buf){
    if (typeof mammoth === 'undefined') throw new Error('Word reader not loaded');
    const res = await mammoth.convertToHtml({ arrayBuffer: buf });
    const doc = new DOMParser().parseFromString(res.value, 'text/html');
    const text = kadessaWordHtmlToText(doc.body);
    const imgs = doc.querySelectorAll('img').length;
    return {
      text: text,
      stats: {
        headings: doc.querySelectorAll('h1,h2,h3,h4,h5,h6').length,
        tables: doc.querySelectorAll('table').length,
        words: text.split(/\s+/).filter(Boolean).length,
        images: imgs
      },
      note: imgs ? (imgs + ' image(s) inside the Word file were not read, only its text.') : ''
    };
  }

  // Excel/CSV: every sheet gets its own share of the budget, so a big
  // first sheet can't crowd out the second one.
  function kadessaReadWorkbook(wb, maxChars){
    if (typeof XLSX === 'undefined') throw new Error('Excel reader not loaded');
    const names = wb.SheetNames.slice(0, 12);
    const perSheet = Math.max(2500, Math.floor(maxChars / Math.max(1, names.length)));
    const parts = [];
    const sheets = [];
    names.forEach(function(name){
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', blankrows: false, raw: false });
      const cols = aoa.reduce(function(m, r){ return Math.max(m, r.length); }, 0);
      sheets.push({ name: name, rows: aoa.length, cols: cols });
      let block = '## Sheet: ' + name + ' (' + aoa.length + ' rows x ' + cols + ' cols)\n';
      let used = block.length, shown = 0;
      for (let i = 0; i < aoa.length; i++){
        const cells = aoa[i].map(function(v){ return kadessaTidy(v); });
        while (cells.length && cells[cells.length - 1] === '') cells.pop();
        const line = cells.join('\t') + '\n';
        if (used + line.length > perSheet) break;
        block += line; used += line.length; shown++;
      }
      if (shown < aoa.length) block += '... (' + (aoa.length - shown) + ' more rows not shown)\n';
      parts.push(block);
    });
    if (wb.SheetNames.length > names.length) parts.push('... (' + (wb.SheetNames.length - names.length) + ' more sheets not shown)');
    return { text: parts.join('\n'), stats: { sheets: sheets }, note: '' };
  }

  async function kadessaReadPdf(buf){
    if (typeof pdfjsLib === 'undefined') throw new Error('PDF reader not loaded');
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const pages = Math.min(pdf.numPages, 20);
    const out = [];
    for (let p = 1; p <= pages; p++){
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const t = tc.items.map(function(it){ return it.str + (it.hasEOL ? '\n' : ' '); }).join('').replace(/[ \t]+/g, ' ').trim();
      out.push('## Page ' + p + '\n' + t);
    }
    const text = out.join('\n\n');
    let note = '';
    if (pdf.numPages > pages) note = 'Only the first ' + pages + ' of ' + pdf.numPages + ' pages were read.';
    if (text.replace(/## Page \d+/g, '').replace(/\s+/g, '').length < 20) note = 'This PDF has no readable text layer (likely a scan or images).';
    return { text: text, stats: { pages: pdf.numPages }, note: note };
  }

  // Returns { fileType, content, truncated, charCount, stats, note } or
  // { fileType, note } if reading failed. Never throws: a failure here
  // must not break the Data Arrangement ingest that already happened.
  async function kadessaReadFileForChat(file, ext){
    const fileType = kadessaFileTypeOf(ext);
    try {
      let r;
      if (fileType === 'word'){
        r = await kadessaReadWord(await file.arrayBuffer());
      } else if (fileType === 'excel'){
        r = kadessaReadWorkbook(XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' }), KADESSA_FILE_MAX_CHARS);
      } else if (fileType === 'pdf'){
        r = await kadessaReadPdf(await file.arrayBuffer());
      } else if (fileType === 'csv'){
        const wb = XLSX.read(await file.text(), { type: 'string', FS: ext === 'tsv' ? '\t' : undefined, raw: true });
        r = kadessaReadWorkbook(wb, KADESSA_FILE_MAX_CHARS);
      } else {
        r = { text: await file.text(), stats: {}, note: '' };
      }
      let text = String(r.text || '').replace(/\u0000/g, '');
      const total = text.length;
      const truncated = total > KADESSA_FILE_MAX_CHARS || /more rows not shown|more sheets not shown/.test(text);
      if (total > KADESSA_FILE_MAX_CHARS) text = text.slice(0, KADESSA_FILE_MAX_CHARS);
      return { fileType: fileType, content: text, truncated: truncated, charCount: total, stats: r.stats || {}, note: r.note || '' };
    } catch (err){
      console.warn('Kadessa could not read file text', file.name, err);
      return { fileType: fileType, note: 'The file text could not be read (' + (err && err.message ? err.message : 'unknown error') + ').' };
    }
  }

  // Later turns: the few most recent files, shorter excerpts.
  function kadessaRememberAttachments(list){
    list.forEach(function(a){
      if (a.kind !== 'data' || !a.fileContent) return;
      kadessaFileMemory = kadessaFileMemory.filter(function(m){ return m.name !== a.name; });
      kadessaFileMemory.push({
        name: a.name,
        fileType: a.fileType,
        content: a.fileContent.slice(0, KADESSA_RECENT_MAX_CHARS),
        truncated: !!a.contentTruncated || a.fileContent.length > KADESSA_RECENT_MAX_CHARS,
        charCount: a.charCount || a.fileContent.length
      });
    });
    if (kadessaFileMemory.length > KADESSA_RECENT_MAX_FILES) kadessaFileMemory = kadessaFileMemory.slice(-KADESSA_RECENT_MAX_FILES);
  }
  function kadessaRecentFilesContext(excludeNames){
    const skip = excludeNames || [];
    return kadessaFileMemory
      .filter(function(m){ return skip.indexOf(m.name) === -1; })
      .map(function(m){ return { name: m.name, fileType: m.fileType, content: m.content, contentTruncated: m.truncated, charCount: m.charCount }; });
  }
  function kadessaDecorateContext(ctx, pending, recent){
    let out = ctx;
    if (pending) out = Object.assign({}, out || {}, { pendingAttachments: pending });
    if (recent && recent.length) out = Object.assign({}, out || {}, { recentFiles: recent });
    // Settings > Brand Kit > "Kadessa follows my Brand Kit": hand her the saved business details for every turn.
    try {
      const bk = (typeof bkKadessaContext === 'function') ? bkKadessaContext() : null;
      if (bk) out = Object.assign({}, out || {}, { brandKit: bk });   // also on Settings and other screens that send no panel context
    } catch (e) { /* never let this break a chat turn */ }
    // Build 245: every form in the session (ids, titles, response counts,
    // field labels, published state, whether its table is already in Data
    // Arrangement), so Kadessa can tell WHICH form's responses are meant, from
    // any wired panel, not only Make Forms. Only added when a panel context
    // already exists, so panels that send no context still send none.
    if (out && out.activePanel && typeof mfFormsOverviewForKadessa === 'function') {
      try {
        const forms = mfFormsOverviewForKadessa();
        if (forms.length) out = Object.assign({}, out, { forms: forms });
      } catch (e) { /* never let this break a chat turn */ }
    }
    return out;
  }

  async function kadessaHandleAttachmentFile(file){
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp'];
    try {
      if (IMAGE_EXTS.indexOf(ext) !== -1){
        // Images are staged as a logo candidate right away -- the same
        // action a person takes by uploading a logo in the Refine Report
        // modal, just triggered from chat instead. If Kadessa's reply makes
        // clear the person meant something else (a photo to insert, a
        // screenshot of a table), she can still act on it differently;
        // this just means the logo is ALREADY in place the moment she
        // decides to use it, no extra round trip needed.
        const dataUrl = await pdfedSetRefineLogoFromFile(file);
        kadessaPendingAttachments.push({ id: ++kadessaAttachmentSeq, kind: 'logo', name: file.name, ext: ext, dataUrl: dataUrl });
      } else {
        // Word/Excel/CSV/PDF -- straight into Data Arrangement via the
        // app's own real parser (mammoth for .docx, SheetJS for .xlsx,
        // the smart multi-strategy parser for csv/pdf). Runs immediately
        // on attach, not on send, so the person sees the result land in
        // Data Arrangement right away and Kadessa gets a finished dataset
        // to work from rather than a raw file to somehow parse herself.
        // Snapshot which datasets exist before/after so THIS attachment
        // keeps a pointer to exactly the dataset(s) it created (usually
        // one, occasionally more for a multi-sheet workbook), even when
        // other files are ingested before or after it in the same batch.
        const before = (typeof daState !== 'undefined' && daState.datasets) ? daState.datasets.length : 0;
        await daIngestFiles([file]);
        const after = (typeof daState !== 'undefined' && daState.datasets) ? daState.datasets.length : before;
        const newDatasets = (typeof daState !== 'undefined' && daState.datasets) ? daState.datasets.slice(before, after) : [];
        // Also read the file's real text for Kadessa (never throws).
        const read = await kadessaReadFileForChat(file, ext);
        kadessaPendingAttachments.push({
          id: ++kadessaAttachmentSeq, kind: 'data', name: file.name, ext: ext, datasets: newDatasets,
          fileType: read.fileType, fileContent: read.content || '', contentTruncated: !!read.truncated,
          charCount: read.charCount || 0, fileStats: read.stats || null, readNote: read.note || ''
        });
      }
    } catch (err){
      console.error('Kadessa attachment failed', file.name, err);
      toast('Couldn\'t read "' + file.name + '", ' + (err && err.message ? err.message : 'unsupported or corrupted file'), 'error');
    } finally {
      kadessaRenderAttachmentChips();
    }
  }

  attachBtn.addEventListener('click', function(){ attachInput.click(); });
  attachInput.addEventListener('change', async function(){
    const files = Array.from(attachInput.files || []);
    if (!files.length) return;
    // Every file picked (or dropped in across several attach clicks before
    // Send) stages as its own chip and its own entry -- a logo plus an
    // excel plus a Word doc all travel together on the next message. Files
    // are handled one at a time (not Promise.all) so two ingests never
    // race on daState.datasets while snapshotting before/after lengths above.
    for (const f of files) await kadessaHandleAttachmentFile(f);
    attachInput.value = '';
  });

  // -----------------------------------------------------------------
  // Only show Kadessa to signed-in users. Hidden by default; revealed
  // once a real Supabase session is confirmed, and re-checked live
  // on sign-in/sign-out so it never needs a page refresh.
  // -----------------------------------------------------------------
  launcher.style.display = 'none';
  panel.classList.remove('open');

  async function kadessaRefreshVisibility(){
    try{
      const { data: { session } } = await sarvarcSupabase.auth.getSession();
      if(session && session.user){
        launcher.style.display = 'flex';
      } else {
        launcher.style.display = 'none';
        panel.classList.remove('open');
      }
    } catch(e){
      launcher.style.display = 'none';
    }
  }

  kadessaRefreshVisibility();
  try{
    sarvarcSupabase.auth.onAuthStateChange(function(){ kadessaRefreshVisibility(); });
  } catch(e){ /* Supabase not ready yet on this tick, visibility check above still ran */ }

  launcher.addEventListener('click', function(){
    panel.classList.toggle('open');
    if(panel.classList.contains('open')){
      if(thread.children.length === 0){
        kadessaShowWelcome();
      }
      // Flush anything the background watcher noticed while the panel was
      // closed -- it was held back rather than dropped, so opening the
      // panel is when the person actually sees it.
      if(kadessaEyesPendingProactive.length){
        kadessaEyesPendingProactive.forEach(function(t){ addMsg('kadessa', t); });
        kadessaEyesPendingProactive = [];
      }
      kadessaEyesShowBadge(false);
    }
  });
  closeBtn.addEventListener('click', function(){ panel.classList.remove('open'); });

  // ===== KADESSA PANEL REDESIGN (build 280) =================================
  // Status line, expand toggle, new-chat, welcome state, light reply
  // formatting, and live action cards with Undo. Everything here is UI only:
  // it reads what KADESSA_ACTIONS already does and never changes what runs.
  let kadessaLastCancelled = false;

  (function kadessaPaintAvatars(){
    try{
      const core = document.getElementById('kadessa-launcher-core');
      const a = document.getElementById('kadessa-avatar-img');
      if (core && a) a.src = core.src;
    } catch(e){}
  })();

  function kadessaSetStatus(text, mode){
    const el = document.getElementById('kadessa-status');
    if (!el) return;
    el.textContent = '';
    const s = document.createElement('span');
    s.textContent = text;
    el.appendChild(s);
    el.title = text;
    el.setAttribute('data-mode', mode || 'idle');
  }

  // Expand / compact, remembered between visits.
  const kadessaExpandBtn = document.getElementById('kadessa-expand');
  function kadessaApplySize(big){
    panel.classList.toggle('kadessa-big', big);
    if (kadessaExpandBtn) kadessaExpandBtn.title = big ? 'Make smaller' : 'Make bigger';
    try{ localStorage.setItem('kadessaPanelBig', big ? '1' : '0'); } catch(e){}
  }
  try{ if (localStorage.getItem('kadessaPanelBig') === '1') kadessaApplySize(true); } catch(e){}
  if (kadessaExpandBtn) kadessaExpandBtn.addEventListener('click', function(){
    kadessaApplySize(!panel.classList.contains('kadessa-big'));
    thread.scrollTop = thread.scrollHeight;
  });

  // Fresh start.
  const kadessaNewBtn = document.getElementById('kadessa-new');
  if (kadessaNewBtn) kadessaNewBtn.addEventListener('click', function(){
    if (sendBtn.disabled) return; // she is mid-turn, do not pull the thread out from under her
    thread.innerHTML = '';
    history = [];
    kadessaShowWelcome();
  });

  // Welcome state with starter chips.
  const KADESSA_STARTERS = [
    'What can you do here?',
    'Tidy up my chart',
    'Refine my report into my letterhead',
    'Help me redact a file'
  ];
  function kadessaShowWelcome(){
    const wrap = document.createElement('div');
    wrap.className = 'kadessa-welcome';
    const av = document.createElement('div');
    av.className = 'kadessa-welcome-avatar';
    const img = document.createElement('img');
    img.alt = '';
    try{ img.src = document.getElementById('kadessa-launcher-core').src; } catch(e){}
    av.appendChild(img);
    const h = document.createElement('h4');
    h.textContent = "Hi, I'm Kadessa";
    const p = document.createElement('p');
    p.textContent = 'I do more than chat. Tell me what you want and I will make the change in your workspace, and you can undo anything I do.';
    const chips = document.createElement('div');
    chips.className = 'kadessa-chips';
    KADESSA_STARTERS.forEach(function(t){
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kadessa-chip';
      b.textContent = t;
      b.addEventListener('click', function(){
        if (sendBtn.disabled) return;
        input.value = t;
        form.requestSubmit();
      });
      chips.appendChild(b);
    });
    wrap.appendChild(av); wrap.appendChild(h); wrap.appendChild(p); wrap.appendChild(chips);
    thread.appendChild(wrap);
  }
  function kadessaClearWelcome(){
    const w = thread.querySelector('.kadessa-welcome');
    if (w) w.remove();
  }

  // Light formatting for replies: **bold**, `code`, bullet and numbered lists.
  // Text is escaped first, so nothing a reply contains can inject markup.
  function kadessaInline(s){
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+?)`/g, '<code>$1</code>');
  }
  function kadessaFormatInto(el, text){
    el.textContent = '';
    let list = null, listKind = '';
    String(text == null ? '' : text).split('\n').forEach(function(line){
      const bullet = line.match(/^\s*[-*\u2022]\s+(.*)$/);
      const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (bullet || numbered){
        const kind = bullet ? 'ul' : 'ol';
        if (!list || listKind !== kind){
          list = document.createElement(kind); listKind = kind; el.appendChild(list);
        }
        const li = document.createElement('li');
        li.innerHTML = kadessaInline((bullet || numbered)[1]);
        list.appendChild(li);
      } else if (line.trim()){
        list = null; listKind = '';
        const p = document.createElement('div');
        p.className = 'kr-p';
        p.innerHTML = kadessaInline(line);
        el.appendChild(p);
      } else {
        list = null; listKind = '';
      }
    });
  }

  // Action cards.
  const KADESSA_ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const KADESSA_ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const KADESSA_ICON_DASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 12h12"/></svg>';

  function kadessaLogTop(){
    try{
      if (typeof kadessaActionLog !== 'undefined' && kadessaActionLog.length) return kadessaActionLog[kadessaActionLog.length - 1];
    } catch(e){}
    return null;
  }
  function kadessaClockNow(){
    try{ return typeof historyClock !== 'undefined' ? historyClock : null; } catch(e){ return null; }
  }
  function kadessaSectionNow(){
    try{ return typeof unifiedActiveSection === 'function' ? unifiedActiveSection() : null; } catch(e){ return null; }
  }
  // What an action left behind in the app's undo history. Any change that landed in
  // ANY history stack (her own log, or a module's snapshot history such as Data
  // Arrangement) advances the shared clock, so a moved clock means "can undo".
  function kadessaUndoSnapshot(before){
    const clock = kadessaClockNow();
    const top = kadessaLogTop();
    if (before.clock === null || clock === null || clock === before.clock) return null;
    return { logChanged: top !== before.top, logAction: top, clock: clock, section: kadessaSectionNow() };
  }
  function kadessaActTitle(action){
    let t = '';
    try{
      const entry = KADESSA_ACTIONS[action.type];
      if (entry && typeof entry.label === 'function') t = String(entry.label(action.params || {}) || '');
    } catch(e){}
    if (!t){
      t = String((action && action.type) || 'Working').replace(/^[a-z]{1,4}_/, '').replace(/_/g, ' ');
      t = t.charAt(0).toUpperCase() + t.slice(1);
    }
    t = t.replace(/\s*This can be undone with Ctrl\+Z\.?/i, '').trim();
    try{ t = sarvarcKadessaStripEmDash(t); } catch(e){}
    return t.length > 140 ? t.slice(0, 137) + '...' : t;
  }
  function kadessaActCardStart(action, box){
    if (!box){
      box = document.createElement('div');
      box.className = 'kadessa-acts';
      thread.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = 'kadessa-act running';
    const icon = document.createElement('span');
    icon.className = 'kadessa-act-icon';
    const body = document.createElement('div');
    body.className = 'kadessa-act-body';
    const kicker = document.createElement('div');
    kicker.className = 'kadessa-act-kicker';
    kicker.textContent = 'Working';
    const title = document.createElement('div');
    title.className = 'kadessa-act-title';
    const label = kadessaActTitle(action);
    title.textContent = label;
    body.appendChild(kicker); body.appendChild(title);
    el.appendChild(icon); el.appendChild(body);
    box.appendChild(el);
    thread.scrollTop = thread.scrollHeight;
    kadessaSetStatus('Working: ' + label, 'acting');
    return { box: box, el: el, icon: icon, kicker: kicker, label: label };
  }
  function kadessaActCardFinish(card, state, undoable){
    card.el.classList.remove('running');
    card.el.classList.add(state);
    if (state === 'done'){ card.kicker.textContent = 'Done'; card.icon.innerHTML = KADESSA_ICON_CHECK; }
    else if (state === 'fail'){ card.kicker.textContent = "Couldn't finish"; card.icon.innerHTML = KADESSA_ICON_X; }
    else { card.kicker.textContent = 'Skipped'; card.icon.innerHTML = KADESSA_ICON_DASH; }
    if (state === 'done' && undoable){
      // Only the newest change can be undone cleanly, so older Undo buttons go away.
      thread.querySelectorAll('.kadessa-act-undo').forEach(function(b){ b.remove(); });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kadessa-act-undo';
      btn.textContent = 'Undo';
      btn.addEventListener('click', async function(){
        const u = undoable;
        let ok = false;
        btn.disabled = true;
        try{
          if (u.logChanged){
            // She registered this one herself: reverse exactly that action.
            if (kadessaLogTop() === u.logAction){ const r = kadessaUndoLastAction(); ok = !!(r && r.undone); }
          } else if (kadessaClockNow() === u.clock && kadessaSectionNow() === u.section){
            // A module's own history (e.g. a table edit). Nothing else has been
            // recorded since and the person is still in the same area, so the
            // app's own undo will reverse exactly this change, same as Ctrl+Z.
            await unifiedUndo();
            ok = true;
          }
        } catch(e){ ok = false; }
        btn.remove();
        if (ok){
          card.el.classList.remove('done');
          card.el.classList.add('undone');
          card.kicker.textContent = 'Undone';
          card.icon.innerHTML = KADESSA_ICON_DASH;
        } else {
          addMsg('kadessa', "I can't undo that one from here. It may already be undone, or something changed after it. Ctrl+Z steps back through it.");
        }
      });
      card.el.appendChild(btn);
    }
    thread.scrollTop = thread.scrollHeight;
  }

  function addMsg(who, text, attachments){
    kadessaClearWelcome();
    const div = document.createElement('div');
    div.className = 'kadessa-msg ' + who;
    // When this turn carried files, show what was actually sent/received as
    // small thumbnails inside the bubble itself -- otherwise, once the
    // staged chips clear after Send, the thread has no visual record at all
    // that anything was attached, and the message reads as an unexplained
    // blank caption ("Here's the file, use it..." with nothing to look at).
    if (attachments && attachments.length){
      const row = document.createElement('div');
      row.className = 'kadessa-msg-attachments';
      attachments.forEach(function(a){
        const item = document.createElement('div');
        item.className = 'kadessa-msg-attach-item';
        item.appendChild(kadessaAttachThumbEl(a));
        const label = document.createElement('span');
        label.textContent = a.name;
        item.appendChild(label);
        row.appendChild(item);
      });
      div.appendChild(row);
    }
    if (text){
      const textEl = document.createElement('span');
      textEl.className = 'kadessa-msg-text';
      if (who === 'kadessa'){ textEl.classList.add('kadessa-rich'); kadessaFormatInto(textEl, text); }
      else textEl.textContent = text;
      div.appendChild(textEl);
    }
    thread.appendChild(div);
    thread.scrollTop = thread.scrollHeight;
    return div;
  }

  // Chat helpers for js/114 (Ask Kadessa To Build Report). history is reassigned on "New chat", so it is read through a getter.
  window.SarvarcKadessaChat = { addMsg: addMsg, thread: thread, get history(){ return history; } };

  // Thinking indicator: animated particle-collapse + a label that alternates
  // through phrases DERIVED FROM THE REAL WORKSPACE STATE (via getKadessaContext()),
  // not a fixed hardcoded set -- "Scanning your table (12 rows)" instead of a
  // generic "Looking at your workspace" that's true no matter what the user is
  // doing. Falls back to generic phrasing only when no context is available
  // (e.g. Redaction, which isn't wired into getKadessaContext() yet).
  // Cycle stops and cleans itself up via resolveThinkingMsg().
  function buildThinkingLabels(ctx){
    const generic = ['Kadessa is thinking', 'Working on it', 'Almost there'];
    if (!ctx || !ctx.activePanel) return generic;

    if (ctx.activePanel === 'Data Arrangement'){
      return [
        'Kadessa is thinking',
        'Scanning your table (' + ctx.totalRowCount + ' row' + (ctx.totalRowCount === 1 ? '' : 's') + ')',
        ctx.emptyCellsInSample > 0 ? 'Checking for gaps in the data' : 'Checking the data',
        'Almost there'
      ];
    }
    if (ctx.activePanel === 'PDF Editor'){
      return [
        'Kadessa is thinking',
        'Looking at page ' + ctx.activePageNumber + ' of ' + ctx.totalPages,
        'Working on it',
        'Almost there'
      ];
    }
    if (ctx.activePanel === 'Make Forms'){
      return [
        'Kadessa is thinking',
        ctx.formTitle ? 'Reviewing "' + ctx.formTitle + '"' : 'Reviewing your form',
        'Checking ' + ctx.fieldCount + ' field' + (ctx.fieldCount === 1 ? '' : 's'),
        'Almost there'
      ];
    }
    if (ctx.activePanel === 'Diagrams & Graphs'){
      return [
        'Kadessa is thinking',
        'Studying your ' + ctx.chartType + ' chart',
        'Working on it',
        'Almost there'
      ];
    }
    return generic;
  }

  function addThinkingMsg(ctx){
    const labels = buildThinkingLabels(ctx);
    const div = document.createElement('div');
    div.className = 'kadessa-msg kadessa kadessa-thinking';
    div.innerHTML =
      '<span class="kadessa-vortex">' +
        '<span class="kadessa-particle" style="--px:9px; --py:-9px; animation-delay:0s;"></span>' +
        '<span class="kadessa-particle" style="--px:-10px; --py:6px; animation-delay:0.35s;"></span>' +
        '<span class="kadessa-particle" style="--px:8px; --py:9px; animation-delay:0.7s;"></span>' +
        '<span class="kadessa-particle" style="--px:-7px; --py:-8px; animation-delay:1.05s;"></span>' +
        '<span class="kadessa-vortex-core"></span>' +
      '</span>' +
      '<span class="kadessa-thinking-label">' + labels[0] + '</span>';
    thread.appendChild(div);
    thread.scrollTop = thread.scrollHeight;

    let i = 0;
    const labelEl = div.querySelector('.kadessa-thinking-label');
    div._kadessaLabelTimer = setInterval(function(){
      i = (i + 1) % labels.length;
      labelEl.style.opacity = '0';
      setTimeout(function(){
        labelEl.textContent = labels[i];
        labelEl.style.opacity = '1';
      }, 180);
    }, 1800);

    return div;
  }

  function resolveThinkingMsg(div, text){
    if (div._kadessaLabelTimer) clearInterval(div._kadessaLabelTimer);
    div.classList.remove('kadessa-thinking');
    div.innerHTML = '';
    div.classList.add('kadessa-rich');
    kadessaFormatInto(div, text);
  }

  // -----------------------------------------------------------------
  // getKadessaContext(): pulls whatever the app currently knows about the
  // active document/panel so Kadessa can reason about vague feedback like
  // "this looks awkward" instead of guessing blind.
  //
  // Wired so far: Data Arrangement, PDF Editor, Make Forms, Diagrams & Graphs.
  // Redaction isn't wired yet -- that returns null still.
  //
  // NOTE ON PRIVACY:
  // - Data Arrangement: sends a SAMPLE of real cell values (see note below).
  // - PDF Editor: sends only lightweight page METADATA (page count, current
  //   page type, whether it's been edited, current tool/zoom). It never
  //   sends the actual page image/dataUrl -- that would mean uploading the
  //   user's actual document content, which goes against the "pipeline not
  //   file collection" stance. This keeps Kadessa aware of *state*, not *content*.
  // - Make Forms: sends the form's structure (title, description, field
  //   labels/types/required flags) -- not any submitted response data.
  // -----------------------------------------------------------------
  function getKadessaContextBase(){
    try{
      // Showcase is an overlay, not a panel: while it is open she works in it.
      if (window.sppKadessa && window.sppKadessa.isOpen()){
        const sc = window.sppKadessa.context();
        sc.attachedImages = kadessaPendingAttachments.filter(function(a){ return a.kind === 'logo' && a.dataUrl; }).map(function(a){ return a.name; });
        return sc;
      }
      const sec = (typeof unifiedActiveSection === 'function') ? unifiedActiveSection() : '';

      if (sec === 'dataarrange' && typeof daState !== 'undefined'){
        const hasDatasets = !!(daState.datasets && daState.datasets.length);
        const ds = hasDatasets
          ? ((daState.activeId && daState.datasets.find(function(d){ return d.id === daState.activeId; })) || daState.datasets[0])
          : null;
        // No table open yet (the "Drop your file here" / blank-state screen).
        // Still report activePanel so the Worker keeps offering
        // da_create_table / da_create_table_from_template here -- table
        // creation is exactly the action needed on THIS screen, so it must
        // not require a table to already exist.
        if (!ds){
          return {
            activePanel: 'Data Arrangement',
            noTableOpen: true,
            datasetName: null,
            headers: [],
            totalRowCount: 0,
            sampleRows: [],
            emptyCellsInSample: 0,
            columnStats: [],
            activeFilter: null
          };
        }
        if(ds){
          const sampleRows = (ds.rows || []).slice(0, 15);
          let emptyCells = 0;
          sampleRows.forEach(function(row){
            row.forEach(function(cell){
              if(cell === '' || cell === null || cell === undefined) emptyCells++;
            });
          });
          // Raw rows beyond #15 are never sent (payload size), but Kadessa
          // still needs to reason about the WHOLE column for things like
          // "mark important values" or "flag anything above average" --
          // so instead of more rows, she gets a per-column summary computed
          // over every row. For a numeric column that's min/max/avg/count;
          // for a text column it's the most common values and their
          // counts (capped at 5) so she can reason about categories
          // ("mostly 'Paid', a few 'Overdue'") without seeing every row.
          // This is what backs da_highlight_by_condition/_top_bottom, which
          // apply against ds.rows in full, not this summary -- the summary
          // is only for Kadessa to DECIDE the rule, the actions do the actual
          // whole-table scan themselves.
          const columnStats = (ds.headers || []).map(function(h, ci){
            const nums = [];
            const textCounts = {};
            let nonEmpty = 0;
            (ds.rows || []).forEach(function(row, ri){
              let v = row[ci];
              if (typeof v === 'string' && v.trim().startsWith('=')) {
                v = daFormulaDisplayValue(ds, ri, ci).display;
              }
              if (v === '' || v === null || v === undefined) return;
              nonEmpty++;
              // Build 299: currency-aware (₹2,22,000.00, (4,500), 1.2Cr) so money columns count as numbers.
              const n = daFilterNum(v);
              if (!isNaN(n) && String(v).trim() !== '') nums.push(n);
              const key = String(v).trim();
              textCounts[key] = (textCounts[key] || 0) + 1;
            });
            const stat = { colIdx: ci, header: h, nonEmptyCount: nonEmpty };
            if (nums.length) {
              stat.numericCount = nums.length;
              stat.min = Math.min.apply(null, nums);
              stat.max = Math.max.apply(null, nums);
              stat.avg = Math.round((nums.reduce(function(a,b){ return a+b; }, 0) / nums.length) * 100) / 100;
            } else {
              stat.topValues = Object.keys(textCounts)
                .sort(function(a, b){ return textCounts[b] - textCounts[a]; })
                .slice(0, 5)
                .map(function(k){ return { value: k, count: textCounts[k] }; });
            }
            return stat;
          });
          // Lets Kadessa answer "is a filter on right now?" and build on top of
          // one ("also hide the empty rows") without needing the user to
          // describe the current state themselves. Mirrors the shape
          // da_set_filter takes so the model can echo/extend it directly.
          const activeFilterRules = (typeof daFilterActiveRules === 'function') ? daFilterActiveRules(ds) : [];
          const activeFilter = activeFilterRules.length ? {
            match: daFilterGetState(ds).match,
            rules: activeFilterRules.map(function(r){ return { colIdx: r.col, operator: r.op, value: r.val, value2: r.val2 }; })
          } : null;
          const filteredView = kadessaFilteredViewForContext(ds);
          return Object.assign({
            activePanel: 'Data Arrangement',
            datasetName: ds.name,
            headers: ds.headers || [],
            totalRowCount: (ds.rows || []).length,
            sampleRows: sampleRows,
            emptyCellsInSample: emptyCells,
            columnStats: columnStats,
            activeFilter: activeFilter
          }, filteredView);
        }
      }

      if (sec === 'pdfeditor' && typeof pdfed !== 'undefined' && pdfed.pages && pdfed.pages.length){
        const page = pdfed.pages[pdfed.active] || pdfed.pages[0];
        const tableFontSizes = page && page.placedTables ? page.placedTables.map(function(t){ return t.fontSize; }).filter(function(v){ return v != null; }) : [];

        // ── Layout geometry check ──────────────────────────────────────
        // Real x/y/w/h numbers, not a guess. Page size falls back to A4 at
        // the same 3.7795 px/mm the rest of the editor uses when a page
        // hasn't set its own pageMM. Every placed table/text/image becomes
        // one bounding box; from those we compute concrete, checkable
        // issues (off-page content, overlapping items, a logo sitting
        // somewhere other than the header band) instead of asking Kadessa to
        // eyeball pixel positions from a description.
        let layoutIssues = [];
        let items = [];
        let overlapReport = [];
        let shapeItems = [];
        const zRank = (typeof pdfedKadessaZRankMap === 'function') ? pdfedKadessaZRankMap(page) : {};
        if (page){
          const PXMM = 3.7795;
          const pgMM = page.pageMM || [210, 297];
          const pageW = pgMM[0] * PXMM, pageH = pgMM[1] * PXMM;

          (page.placedTables || []).forEach(function(t){
            const w = (t.colWidths || []).reduce(function(a,b){ return a+b; }, 0);
            const h = (t.rowHeights || []).reduce(function(a,b){ return a+b; }, 0);
            items.push({ id: t.id, type: 'table', z: zRank[t.id], x: t.x, y: t.y, w: w, h: h, locked: !!t.locked });
          });
          (page.placedTexts || []).forEach(function(t){
            items.push({
              id: t.id, type: t._reportHeaderText ? 'header text' : 'text', z: zRank[t.id], x: t.x, y: t.y,
              // Build 278: the box's REAL rendered size (text boxes have no stored height).
              w: (typeof pdfedKadessaCtxSize === 'function' ? pdfedKadessaCtxSize(page, 'text', t)[0] : (t.w || 0)),
              h: (typeof pdfedKadessaCtxSize === 'function' ? pdfedKadessaCtxSize(page, 'text', t)[1] : (t.h || 0)),
              locked: !!t.locked,
              // A short snippet, not the full string -- enough for Kadessa to match "the
              // heading" / a quoted phrase to a real id without bloating the payload.
              text: String(t.text || '').slice(0, 60),
              fontSizePx: t.fontSize || null,
              color: (typeof t.color === 'string' ? t.color : null),
              opacityPct: Math.round((typeof pdfedGetOpacity === 'function' ? pdfedGetOpacity(t) : (t.opacity != null ? t.opacity : 1)) * 100)
            });
          });
          (page.placedImages || []).forEach(function(im){
            items.push({
              id: im.id, type: im.kind === 'logo' ? 'logo' : (im.kind === 'signature' ? 'signature' : 'image'), z: zRank[im.id],
              decor: (typeof pdfedKadessaIsDecor === 'function' && pdfedKadessaIsDecor(im)) || undefined,
              x: im.x, y: im.y, w: im.w, h: im.h,
              shapedAs: im.shapedAs || undefined,
              liveClip: im.clip ? true : undefined,
              look: (im.clip && im.clip.look) ? { shape: (im.clip.look.shape && (im.clip.look.shape.name || im.clip.look.shape.id)) || undefined, filter: (im.clip.look.fx && im.clip.look.fx.preset) || undefined, strength: (im.clip.look.fx && im.clip.look.fx.strength) } : undefined,
              locked: !!im.locked,
              opacityPct: Math.round((typeof pdfedGetOpacity === 'function' ? pdfedGetOpacity(im) : (im.opacity != null ? im.opacity : 1)) * 100)
            });
          });

          (page.placedShapes || []).forEach(function(sh){
            shapeItems.push({ id: sh.id, type: 'shape', z: zRank[sh.id], x: sh.x, y: sh.y, w: sh.w, h: sh.h, locked: !!sh.locked });
          });
          (page.placedBorders || []).forEach(function(bd){
            shapeItems.push({ id: bd.id, type: 'border', z: zRank[bd.id], x: bd.x, y: bd.y, w: bd.w, h: bd.h, locked: !!bd.locked });
          });

          items.forEach(function(it){
            if (it.x < 0 || it.y < 0 || it.x + it.w > pageW || it.y + (it.h || 0) > pageH){
              layoutIssues.push(it.type + ' (' + it.id + ') extends past the page edge');
            }
          });

          // Build 278: overlaps are measured from the REAL rendered boxes and classified, so a
          // picture placed behind text on purpose is not reported as a problem.
          overlapReport = (typeof pdfedKadessaAnalyzeOverlaps === 'function') ? pdfedKadessaAnalyzeOverlaps(page, pdfed.active) : [];
          overlapReport.forEach(function(o){
            if (!o.intentional) layoutIssues.push(o.type + ': ' + o.a + ' (lower) and ' + o.b + ' (upper), ' + o.overlapPct + '% overlap, ' + o.note);
          });

          const logo = items.find(function(it){ return it.type === 'logo'; });
          if (logo && logo.y > pageH * 0.25){
            layoutIssues.push('logo sits at y=' + Math.round(logo.y) + ', well below the header band (top ~25% of the page) -- likely misplaced');
          }

          const bodyXs = items.filter(function(it){ return it.type === 'table' || it.type === 'text'; }).map(function(it){ return it.x; });
          if (bodyXs.length > 1){
            const spread = Math.max.apply(null, bodyXs) - Math.min.apply(null, bodyXs);
            if (spread > 40) layoutIssues.push('content left-edges vary by ~' + Math.round(spread) + 'px -- items don\'t share a common left margin');
          }
        }

        return {
          activePanel: 'PDF Editor',
          totalPages: pdfed.pages.length,
          activePageNumber: pdfed.active + 1,
          activePageType: page ? page.type : null,
          activePageModified: page ? !!page.modified : null,
          activePageLabel: page ? (page.label || null) : null,
          currentTool: (typeof pdfedAnnotState !== 'undefined') ? pdfedAnnotState.tool : null,
          zoom: pdfed.zoom,
          cropActive: pdfed.cropActive,
          refineReportUsedOnThisDoc: pdfed.refineReportUsed,
          tableCount: page && page.placedTables ? page.placedTables.length : 0,
          textBlockCount: page && page.placedTexts ? page.placedTexts.length : 0,
          imageCount: page && page.placedImages ? page.placedImages.length : 0,
          tableFontSizesVary: tableFontSizes.length > 1 && new Set(tableFontSizes).size > 1,
          layoutIssues: layoutIssues.slice(0, 10),
          // Real per-item id + geometry + (for text) a short content snippet, so a
          // resize/opacity request Kadessa has already understood visually (via
          // pdfed_read_page) or from the person's own description can be grounded
          // to an exact id instead of guessing by "first"/"last"/position -- see
          // pdfed_resize_image/pdfed_resize_text/pdfed_set_opacity. Capped so this
          // never balloons the context on a page with dozens of small placed items.
          placedItems: items.concat(shapeItems).slice(0, 30),
          // Build 278: back-to-front list of ids, the measured overlaps on this page, and the flag
          // the Worker uses to know this client has pdfed_move_item / _arrange_layer / _resolve_overlaps.
          stackOrder: Object.keys(zRank).sort(function(a, b){ return zRank[a] - zRank[b]; }).slice(0, 40),
          overlaps: overlapReport.slice(0, 12),
          assetLayout: (typeof pdfedKadessaMoveItem === 'function'),
          showcaseHands: !!window.sppKadessa,
          // Build 275: presence of imageShaper is how the Worker knows this client has the full shape builder.
          imageShaper: (typeof pdfedKadessaShaperContext === 'function') ? pdfedKadessaShaperContext() : undefined,
          liveClipLook: true,
          galleryImages: (typeof pdfedKadessaGalleryContext === 'function') ? pdfedKadessaGalleryContext() : undefined,
          // Build 242: real page size in canvas px, the page's own background
          // colour, and how far down the page existing content already reaches
          // (percent of page height). Kadessa uses these with the screenshot to
          // choose a region for pdfed_add_text_to_page.
          pageSizePx: (typeof pdfedKadessaPageSizePx === 'function') ? pdfedKadessaPageSizePx(page, pdfed.active) : null,
          // Build 277: real page size in mm (so Kadessa knows A4 vs 16:9), and the flag the Worker
          // uses to know this client has pdfed_resize_canvas.
          pageMM: page ? (page.pageMM || null) : null,
          canvasResize: (typeof pdfedKadessaResizeCanvas === 'function'),
          // Build 300+: tells the Worker this client has pdfed_pick_canvas_style, and what the catalogue and the open page hold.
          canvasStyleJudge: (typeof kadessaPickCanvasStyle === 'function'),
          canvasStyles: (typeof kadessaCanvasStyleContext === 'function') ? kadessaCanvasStyleContext() : undefined,
          pageBgColor: page ? (page.bgColor || null) : null,
          contentBottomPct: (function(){
            try {
              if (typeof pdfedKadessaPageSizePx !== 'function' || !page) return null;
              const sz = pdfedKadessaPageSizePx(page, pdfed.active);
              return Math.round(Math.min(100, pdfedKadessaContentBottomPx(page, pdfed.active) / sz[1] * 100));
            } catch (e) { return null; }
          })(),
          // Page transitions already set (afterPage N = the change from page N to N+1) and a
          // light per-page overview, so Kadessa can choose transitions from what the document
          // actually is instead of guessing. Full text still comes from pdfed_read_page.
          pageTransitions: (function(){
            try {
              const out = [];
              for (let i = 0; i < pdfed.pages.length - 1; i++) {
                const a = pdfedAnimGet(pdfed.pages[i]);
                if (a) out.push({ afterPage: i + 1, type: a.type, label: a.label || undefined, ms: a.ms });
              }
              return out;
            } catch (e) { return []; }
          })(),
          pagesOverview: (function(){
            try {
              return pdfed.pages.slice(0, 40).map(function(pg, i){
                let snip = '';
                try { const t0 = (pg.placedTexts || [])[0]; snip = t0 ? String(t0.text || t0.html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) : ''; } catch (e2) {}
                return { n: i + 1, type: pg.type, label: pg.label || undefined, texts: (pg.placedTexts || []).length, images: (pg.placedImages || []).length, tables: (pg.placedTables || []).length, firstText: snip || undefined };
              });
            } catch (e) { return []; }
          })()
          // Deliberately NOT included: page.dataUrl (the actual rendered image/content),
          // and text/tables beyond the 60-char snippet above -- use pdfed_read_page for
          // the full page content.
        };
      }

      // FIX: PDF Editor open but EMPTY (no pages yet). Before this, the block above
      // only ran when pdfed.pages had at least one page, so an empty editor sent
      // Kadessa NO context at all (null), the Worker offered her only generic tools,
      // and she said she couldn't create a page. Now she gets a minimal context so
      // pdfed_insert_page is offered. layoutIssues is deliberately left out so the
      // background "eyes" watcher (needs an array) stays quiet on an empty editor.
      if (sec === 'pdfeditor' && typeof pdfed !== 'undefined' && (!pdfed.pages || !pdfed.pages.length)){
        return {
          activePanel: 'PDF Editor',
          totalPages: 0,
          activePageNumber: 0,
          noDocumentOpen: true,
          imageShaper: (typeof pdfedKadessaShaperContext === 'function') ? pdfedKadessaShaperContext() : undefined,
          liveClipLook: true,
          canvasStyleJudge: (typeof kadessaPickCanvasStyle === 'function'),
          canvasStyles: (typeof kadessaCanvasStyleContext === 'function') ? kadessaCanvasStyleContext() : undefined,
          galleryImages: (typeof pdfedKadessaGalleryContext === 'function') ? pdfedKadessaGalleryContext() : undefined
        };
      }

      if (sec === 'makeforms' && typeof mfState !== 'undefined'){
        if (mfState.forms && mfState.forms.length){
          const form = mfState.forms.find(function(f){ return f.id === mfState.currentId; }) || mfState.forms[0];
          if(form){
            // responseCount/isPublished let Kadessa answer "how many responses
            // did I get" or reason about whether syncing/exporting makes
            // sense without needing a round trip just to check -- and let
            // her word her replies accurately (e.g. not offering to "check
            // for new online responses" on a form that was never published).
            const responses = (typeof mfGetResponses === 'function') ? mfGetResponses(form) : (form.responses || []);
            return {
              activePanel: 'Make Forms',
              // Build 245: the fallback above picks forms[0] when nothing is
              // open (gallery view), so say plainly whether THIS form is the
              // one on screen and give its id -- otherwise "this form" would
              // silently mean "the first form in the list".
              formId: form.id,
              formIsOpenInEditor: form.id === mfState.currentId,
              formTitle: form.title,
              formDescription: form.desc || '',
              fieldCount: (form.fields || []).length,
              // js/110: every item with its position n, its question number q (section headings have none), its id, the real choices.
              fields: (window.mfEditKadessa ? window.mfEditKadessa.overview(form) : (form.fields || []).map(function(f){
                return { type: f.type, label: f.label, required: !!f.required };
              })),
              questionCount: (window.mfEditKadessa ? window.mfEditKadessa.questionCount(form) : undefined),
              isPublished: !!form.publishedId,
              shareUrl: form.publishedId ? (typeof window.mfShareLink === 'function' ? window.mfShareLink(form) : (SARVARC_FORMS_PUBLIC_BASE_URL + '/?f=' + form.shareSlug)) : null,
              responseCount: responses.length
            };
          }
        }
        // No form open yet (fresh "My Forms" gallery, 0 forms, or none
        // selected). Without this branch, getKadessaContext fell through to
        // `return null` here, which meant context.activePanel was
        // undefined -- and since toolsForContext() looks up tools by
        // activePanel, that silently hid EVERY Make Forms tool (including
        // mf_create_form) any time the gallery was empty. That's the
        // second half of why "create a form" did nothing: even after
        // adding mf_create_form, the backend would never have been told
        // it was allowed to offer it.
        return {
          activePanel: 'Make Forms',
          formTitle: null,
          formDescription: '',
          fieldCount: 0,
          fields: [],
          noFormOpenYet: true
        };
      }

      if (sec === 'diagrams' && typeof dgState !== 'undefined'){
        // Wrapped separately from the outer function-level try/catch: if any
        // of the richer detail-gathering below (column type detection,
        // grouped-series mapping, etc.) throws on some real-world dataset
        // shape we didn't anticipate, the OUTER catch used to discard the
        // ENTIRE context -- including activePanel -- which meant Kadessa lost
        // track of even being in Diagrams & Graphs at all, and (since
        // captureVisionSnapshot bails out on a null context) the chart
        // screenshot silently stopped being sent too. Now a failure here
        // still falls through to a minimal but valid context below, so
        // Kadessa at minimum always knows what panel she's in and gets the
        // chart image, even if the extra column/type details couldn't be
        // computed this turn.
        try {
          // The chart-so-far (chartType/rows) only tells Kadessa what's CURRENTLY plotted.
          // If the user asks for a diagram of columns that aren't the current X/Y pick
          // (e.g. "customers vs unit price" while a Date/Quantity chart is showing),
          // Kadessa needs the full source-table column list -- with types -- to know
          // those columns exist at all and which colIdx to hand dg_set_x_axis /
          // dg_set_y_axis. dgUploadParsed holds that raw table once anything's been
          // pasted/uploaded into this module; expose it (trimmed) alongside the
          // current chart state rather than only the current chart state.
          let availableColumns = [];
          if (typeof dgUploadParsed !== 'undefined' && dgUploadParsed && Array.isArray(dgUploadParsed.headers)){
            availableColumns = dgUploadParsed.headers.map(function(h, i){
              let kind = 'text';
              try {
                if (dgColumnIsDate(i)) kind = 'date';
                else if (dgColumnIsNumeric(i)) kind = 'numeric';
                else if (dgIsIdentifierColumn(i)) kind = 'identifier';
              } catch(e){ /* leave as text if a detector throws on odd data */ }
              return { colIdx: i, name: h, kind: kind };
            });
          }

          const base = {
            activePanel: 'Diagrams & Graphs',
            availableColumns: availableColumns.slice(0, 40),
            chartTypeGuidance: 'availableColumns lists every column in the source table the user pasted/uploaded here, with its detected kind (text/numeric/date/identifier). The user will often name a field by abbreviation, business jargon, or a rough paraphrase rather than the exact header text -- e.g. "CAC" for a column literally named "Customer Acquisition Cost", "rev" for "Revenue", "qty" for "Quantity". Resolve by MEANING, not literal string closeness: read each available column name for what it represents and pick the one the user\'s term most plausibly refers to. If exactly one column is a confident semantic match for each side of the request, call dg_set_x_axis/dg_set_y_axis with those colIdx values, then dg_set_type. Suggested type defaults: categorical or identifier X + numeric Y -> bar; date X + numeric Y -> line; numeric X + numeric Y -> scatter; more than one Y column selected -> grouped bar. If a named field has no plausible match in availableColumns at all, or if two+ columns could equally be what they mean (e.g. both "Cost" and "Cost per Unit" could be "cst"), do NOT guess -- name the columns you considered and ask which one in a short reply instead of calling an action. Only fall back to the currently-plotted chartType/rows below if the user\'s request doesn\'t clearly name different columns.'
          };

          if (dgState.type === 'grouped'){
            return Object.assign(base, {
              chartType: 'grouped bar',
              categories: (dgState.groupedCategories || []).slice(0, 30),
              series: (dgState.groupedSeries || []).slice(0, 10).map(function(s){
                return { name: s.name, values: (s.values || []).slice(0, 30) };
              })
            });
          }
          return Object.assign(base, {
            chartType: dgState.type,
            rows: (dgState.rows || []).slice(0, 30).map(function(r){
              return { label: r.label, value: r.value };
            }),
            rowCount: (dgState.rows || []).length
          });
        } catch(e){
          console.warn('getKadessaContext: Diagrams detail-gathering failed, falling back to minimal context', e);
          return { activePanel: 'Diagrams & Graphs', chartType: (dgState && dgState.type) || null };
        }
      }


      return null;
    } catch(e){ return null; }
  }

  // ── KADESSA ACTIONS ──────────────────────────────────────────────────────
  // "do it for me" powers. Every entry dispatches straight to an existing,
  // already-tested module function -- Kadessa never gets a separate code path
  // that mutates state on its own. That means every action here inherits
  // that module's existing undo/redo + Yjs collab sync for free.
  //
  // risk: 'safe' runs immediately. 'confirm' shows the existing app-wide
  // confirm modal (sarvarcModalConfirm) first and only runs if the user
  // taps through. Redaction has no entries here at all, on purpose --
  // it's the one module Kadessa doesn't get to touch yet.
  // ═══════════════════════════════════════════════════════════════════════
  // DIAGRAMS & GRAPHS HANDS (Kadessa v57). Every function here calls an existing, already-tested
  // dg* function, so undo/redo, persistence, history and collab sync come for free.
  // ═══════════════════════════════════════════════════════════════════════
  var KDG_GROUPED = ['grouped', 'hstacked', 'tornado', '3d-grouped-bar'];

  function kdgEnsureSection(){
    if (typeof unifiedActiveSection === 'function' && typeof navigate === 'function' && unifiedActiveSection() !== 'diagrams') navigate('diagrams');
  }
  function kdgEnsureMode(mode){
    if (typeof dgActiveMode !== 'undefined' && dgActiveMode !== mode) dgSetDgMode(mode);
  }
  function kdgTypeNeedsSeries(t){ return KDG_GROUPED.indexOf(t) !== -1; }
  function kdgTypeLabel(t){
    return ({ grouped: 'grouped bar', hstacked: 'horizontal stacked bar', tornado: 'tornado', '3d-grouped-bar': '3D grouped bar',
      '3d-bar': '3D bar', '3d-histogram': '3D histogram', '3d-scatter': '3D scatter', '3d-boxplot': '3D box plot' })[t] || t;
  }

  // Safe type switch: refuses a switch the data cannot support instead of showing an empty canvas.
  function kdgSetType(t){
    if (!t) return null;
    kdgEnsureSection(); kdgEnsureMode('chart');
    if (kdgTypeNeedsSeries(t) && !(dgState.groupedSeries && dgState.groupedSeries.length > 1)) {
      return { say: 'A ' + kdgTypeLabel(t) + ' chart needs two or more series (for example 2025 and 2026 per month), and this chart has one. Give me the second set of numbers and I will build it.' };
    }
    if (t === 'tornado' && dgState.groupedSeries && dgState.groupedSeries.length !== 2) {
      return { say: 'A tornado chart compares exactly two series, and this chart has ' + dgState.groupedSeries.length + '. Tell me which two to compare.' };
    }
    dgSetType(t);
    return null;
  }

  // Style settings shared by dg_build_chart, dg_style_chart and dg_build_map. Returns lines for things that do not apply.
  function kdgApplyStyle(p, notes){
    var el;
    if (p.title !== undefined){ el = document.getElementById('dgTitleInput'); if (el) el.value = p.title; }
    if (p.x_axis_title !== undefined){ el = document.getElementById('dgXAxisTitleInput'); if (el) el.value = p.x_axis_title; }
    if (p.y_axis_title !== undefined){ el = document.getElementById('dgYAxisTitleInput'); if (el) el.value = p.y_axis_title; }
    if (p.currency_symbol) dgState.currencySymbol = p.currency_symbol;
    if (p.number_format){
      el = document.getElementById('dgFormatSelect');
      if (el) el.value = p.number_format; // 'plain' has no option, which selects "" = the plain default, same as the templates
      dgState.formatUserSet = true;
      if (typeof dgSyncFormatUI === 'function') dgSyncFormatUI();
    }
    var t = dgState.type;
    function chip(inputId, chipId, on){
      var cb = document.getElementById(inputId); if (!cb) return;
      cb.checked = !!on;
      var c = document.getElementById(chipId); if (c) c.classList.toggle('active', !!on);
    }
    if (p.show_legend !== undefined) chip('dgLegendToggle', 'dgLegendChip', p.show_legend);
    if (p.show_values !== undefined) chip('dgValuesToggle', 'dgValuesChip', p.show_values);
    if (p.trendline !== undefined){
      if (p.trendline && DG_TREND_TYPES.indexOf(t) === -1) notes.push('a trendline does not apply to a ' + kdgTypeLabel(t) + ' chart');
      else chip('dgTrendlineToggle', 'dgTrendChip', p.trendline);
    }
    if (p.growth_mode !== undefined){
      if (p.growth_mode && DG_GROWTH_TYPES.indexOf(t) === -1) notes.push('growth mode only works on bar, line and area charts');
      else chip('dgGrowthToggle', 'dgGrowthChip', p.growth_mode);
    }
    if (p.hologram !== undefined){
      if (p.hologram && !dgIs3DType(t)) notes.push('the hologram look only applies to the 3D chart types');
      else chip('dgHologramToggle', 'dgHologramChip', p.hologram);
    }
    if (p.palette){
      el = document.getElementById('dgSchemeSelect'); if (el) el.value = p.palette;
      dgSetPaletteScheme(p.palette);
    }
    if (p.bar_radius !== undefined){
      if (DG_RADIUS_TYPES.indexOf(t) === -1) notes.push('rounded corners only apply to bar style charts');
      else dgOnBarRadiusInput(p.bar_radius);
    }
    if (p.same_color){
      el = document.getElementById('dgSameColorInput'); if (el) el.value = p.same_color;
      dgState.sameColor = p.same_color;
      el = document.getElementById('dgSameColorToggle'); if (el) el.checked = true;
      dgToggleSameColor(true);
    }
  }

  function kdgSay(notes, built){
    if (!notes.length) return built ? { say: built } : null;
    return { say: (built ? built + ' ' : '') + 'Heads up: ' + notes.join('; ') + '.' };
  }

  function kdgBuildChart(p){
    kdgEnsureSection(); kdgEnsureMode('chart');
    var type = p.chart_type || 'bar';
    var grouped = kdgTypeNeedsSeries(type);
    if (grouped && !(p.categories && p.categories.length && p.series && p.series.length)) throw new Error('a ' + kdgTypeLabel(type) + ' chart needs categories and series');
    if (!grouped && !(p.rows && p.rows.length)) throw new Error('no data points to draw');
    // palette first, so colours below come from it
    if (p.palette){
      var sel = document.getElementById('dgSchemeSelect'); if (sel) sel.value = p.palette;
      dgState.paletteScheme = p.palette;
      try { dgRenderPalette(); } catch (e) {}
    }
    var scheme = dgCurrentScheme();
    dgState.sameColorMode = false;
    var sameBox = document.getElementById('dgSameColorToggle'); if (sameBox) sameBox.checked = false;
    if (grouped){
      dgState.groupedCategories = p.categories.slice();
      dgState.groupedSeries = p.series.map(function(s, i){ return { name: s.name, color: s.color || scheme[i % scheme.length], values: s.values.slice() }; });
      dgState.rows = p.categories.map(function(c, i){ return { label: c, value: Number(p.series[0].values[i]) || 0, color: scheme[i % scheme.length] }; });
    } else {
      dgState.rows = p.rows.map(function(r, i){ return { label: r.label, value: r.value, color: r.color || scheme[i % scheme.length] }; });
      dgState.groupedCategories = []; dgState.groupedSeries = [];
    }
    dgState.texts = []; // a rebuilt chart starts without the old chart's notes
    dgSetType(type);
    var notes = [];
    var style = Object.assign({}, p);
    delete style.palette; // already applied above
    if (style.title === undefined) style.title = ''; // never keep the previous chart's title on a new chart
    if (style.number_format === undefined){
      dgState.formatUserSet = false;
      var fs = document.getElementById('dgFormatSelect'); if (fs) fs.value = 'plain';
      if (typeof dgSyncFormatUI === 'function') dgSyncFormatUI();
    }
    kdgApplyStyle(style, notes);
    dgRenderRows();
    dgRender();
    return kdgSay(notes, null);
  }

  function kdgStyleChart(p){
    kdgEnsureSection(); kdgEnsureMode('chart');
    var notes = [];
    kdgApplyStyle(p, notes);
    dgRender();
    return kdgSay(notes, null);
  }

  function kdgEditRows(p){
    kdgEnsureSection(); kdgEnsureMode('chart');
    if (dgUsesGroupedData()) return { say: 'This is a multi series chart. Send me the full set of numbers and I will rebuild it with the change.' };
    var rows = dgState.rows, scheme = dgCurrentScheme(), missing = [];
    function find(label){
      var l = String(label || '').toLowerCase();
      var i = rows.findIndex(function(r){ return String(r.label).toLowerCase() === l; });
      if (i === -1) i = rows.findIndex(function(r){ return String(r.label).toLowerCase().indexOf(l) !== -1 && l; });
      return i;
    }
    (p.ops || []).forEach(function(o){
      if (o.op === 'add'){
        var i = rows.length;
        rows.push({ label: o.label, value: o.value !== undefined ? o.value : 0, color: o.color || (dgState.sameColorMode ? dgState.sameColor : scheme[i % scheme.length]) });
      } else if (o.op === 'update'){
        var k = find(o.label);
        if (k === -1){ missing.push(o.label); return; }
        if (o.new_label) rows[k].label = o.new_label;
        if (o.value !== undefined) rows[k].value = o.value;
        if (o.color && !dgState.sameColorMode) rows[k].color = o.color;
      } else if (o.op === 'remove'){
        var j = find(o.label);
        if (j === -1){ missing.push(o.label); return; }
        rows.splice(j, 1);
      } else if (o.op === 'sort'){
        var dir = o.order === 'asc' ? 1 : -1;
        if (o.by === 'label') rows.sort(function(a, b){ return dir * String(a.label).localeCompare(String(b.label)); });
        else rows.sort(function(a, b){ return dir * (a.value - b.value); });
      } else if (o.op === 'top_n'){
        rows.sort(function(a, b){ return b.value - a.value; });
        rows.splice(o.n);
      }
    });
    if (!rows.length) throw new Error('that would leave the chart with no data points');
    dgRenderRows();
    dgRefreshChart();
    if (missing.length) return { say: 'I could not find ' + missing.map(function(m){ return '"' + m + '"'; }).join(', ') + ' on the chart. The labels are: ' + rows.slice(0, 12).map(function(r){ return r.label; }).join(', ') + '.' };
    return null;
  }

  function kdgAddText(p){
    kdgEnsureSection(); kdgEnsureMode('chart');
    var fs = p.font_size || 20, txt = p.text || 'Text';
    var pos = dgFindSmartTextPosition(Math.max(60, txt.length * fs * 0.6), fs * 1.4);
    dgState.texts.push({ id: 'dgtxt_' + (++dgTextSeq), text: txt, x: pos.x, y: pos.y, fontSize: fs, color: p.color || '#101820', bold: p.bold !== false, align: 'left', fontFamily: 'Inter' });
    dgRenderTextOverlay();
    dgPersist();
  }

  async function kdgBuildDiagram(p){
    if (!p.mermaid_code) throw new Error('no diagram code to draw');
    kdgEnsureSection();
    dgSetDgMode('flow');
    var ta = document.getElementById('dgFlowInput'), ti = document.getElementById('dgFlowTitleInput');
    if (!ta) throw new Error('the diagram box is not available');
    ta.value = p.mermaid_code;
    if (ti) ti.value = p.title || 'Diagram';
    await dgFlowRender();
    var err = document.getElementById('dgFlowError');
    if (err && err.style.display !== 'none' && err.textContent){
      return { say: 'The diagram came out with an error (' + err.textContent.replace(/^Syntax error:\s*/, '').slice(0, 140) + '). Say "fix it" and I will redraw it with simpler wording.' };
    }
    return null;
  }

  function kdgBuildMap(p){
    if (!p.rows || !p.rows.length) throw new Error('no countries to shade');
    kdgEnsureSection();
    dgSetDgMode('map');
    if (p.palette){
      var sel = document.getElementById('dgSchemeSelect'); if (sel) sel.value = p.palette;
      dgState.paletteScheme = p.palette;
      try { dgRenderPalette(); } catch (e) {}
    }
    var scheme = dgCurrentScheme();
    dgState.groupedCategories = []; dgState.groupedSeries = [];
    dgState.rows = p.rows.map(function(r){ return { label: r.country, value: r.value, color: scheme[0] }; });
    var notes = [];
    var style = { title: p.title || '', number_format: p.number_format, currency_symbol: p.currency_symbol };
    if (!style.number_format){ dgState.formatUserSet = false; delete style.number_format; }
    if (!style.currency_symbol) delete style.currency_symbol;
    kdgApplyStyle(style, notes);
    dgRenderRows();
    dgRender();
    var countryHits = dgState.rows.filter(function(r){ return dgResolveCountry(r.label); }).length;
    var stateGuess = null;
    try { stateGuess = dgDetectStatesCountry(dgState.rows); } catch (e) {}
    if (stateGuess && stateGuess.matched > countryHits){
      try { dgAutoShowStateMap(stateGuess.country); } catch (e) {}
      return { say: 'These look like ' + stateGuess.country + ' states, so I opened the ' + stateGuess.country + ' state map.' };
    }
    var unknown = dgState.rows.filter(function(r){ return !dgResolveCountry(r.label); }).map(function(r){ return r.label; });
    if (unknown.length) return { say: 'I could not match ' + unknown.slice(0, 6).join(', ') + (unknown.length > 6 ? ' and ' + (unknown.length - 6) + ' more' : '') + ' to a country, so they are not shaded. English country names work best.' };
    return null;
  }


  // Chart straight from the open Data Arrangement table, by column NAME, on the whole table (or only the filtered rows).
  // One step: no "send to Diagrams" popup, no index guessing, no chain of calls that can stall halfway.
  function kdgFindCol(headers, want){
    var w = String(want == null ? '' : want).trim().toLowerCase();
    if (!w) return -1;
    var i = headers.findIndex(function(h){ return String(h).trim().toLowerCase() === w; });
    if (i === -1) i = headers.findIndex(function(h){ var s = String(h).toLowerCase(); return s.indexOf(w) !== -1 || (s.length > 2 && w.indexOf(s) !== -1); });
    if (i === -1 && /^\d+$/.test(w) && Number(w) < headers.length) i = Number(w);
    return i;
  }
  function kdgChartFromTable(p){
    var ds = (typeof daGetActive === 'function') ? daGetActive() : null;
    if (!ds || !ds.headers || !ds.headers.length) throw new Error('there is no table open to chart');
    var xi = kdgFindCol(ds.headers, p.x_column);
    var yis = (p.y_columns || []).map(function(n){ return kdgFindCol(ds.headers, n); });
    if (xi === -1) throw new Error('I could not find a column called "' + p.x_column + '". The columns are: ' + ds.headers.slice(0, 15).join(', '));
    var bad = (p.y_columns || []).filter(function(n, k){ return yis[k] === -1; });
    if (bad.length) throw new Error('I could not find ' + bad.map(function(b){ return '"' + b + '"'; }).join(', ') + '. The columns are: ' + ds.headers.slice(0, 15).join(', '));
    yis = yis.filter(function(v, k){ return v !== xi && yis.indexOf(v) === k; });
    if (!yis.length) throw new Error('pick at least one value column that is different from the label column');
    var all = daComputedRowsForExport(ds);
    var keep = (p.filtered_only === true && typeof kadessaFilteredRowIdxs === 'function') ? kadessaFilteredRowIdxs(ds) : null;
    if (keep) all = keep.map(function(ri){ return all[ri]; });
    var cols = [xi].concat(yis);
    var prof = kadessaProfileColumns(ds);
    var aggMode = String(p.aggregate || 'auto').toLowerCase();
    var xKind = prof[xi] && prof[xi].kind;
    var xKeys = {}, repeated = false;
    all.forEach(function(r){ var k = String(r[xi]).trim(); if (xKeys[k]) repeated = true; xKeys[k] = 1; });
    var aoa;
    if (aggMode !== 'none' && (repeated || aggMode === 'count')){
      var groups = {}, order = [];
      // A real zero is not always real: a distance, price or population of 0 means "not recorded" (js/96).
      var zb = yis.map(function(c){ return typeof daSpZeroIsBlank === 'function' && daSpZeroIsBlank(ds.headers[c]); });
      var bucketMonth = (xKind === 'date' && Object.keys(xKeys).length > 31);
      all.forEach(function(r){
        var k = String(r[xi]).trim();
        if (bucketMonth){ var d = new Date(k); if (!isNaN(d)) k = d.toLocaleString('en-US', { month: 'short', year: 'numeric' }); }
        if (!groups[k]){ groups[k] = { n: 0, t: yis.map(function(){ return { sum: 0, n: 0 }; }), ts: (new Date(String(r[xi]).trim())).getTime(), f: yis.map(function(){ return null; }) }; order.push(k); }
        var g = groups[k]; g.n++;
        yis.forEach(function(c, j){ var v = daFilterNum(r[c]); if (!isNaN(v)){ g.t[j].sum += v; g.t[j].n++; if (g.f[j] === null && !(zb[j] && v === 0)) g.f[j] = v; } });
      });
      if (xKind === 'date') order.sort(function(a, b){ return (groups[a].ts || 0) - (groups[b].ts || 0); });
      var how = yis.map(function(c, j){
        if (aggMode === 'sum' || aggMode === 'average' || aggMode === 'count') return aggMode;
        // The number never changes inside a group (Mars is always 227.9): it belongs to the group, so take it ONCE, never add it up.
        if (typeof daSpIsPropertyOf === 'function' && daSpIsPropertyOf(all, xi, c, zb[j]).ok) return 'first';
        return (prof[c] && prof[c].combine) || 'sum';
      });
      var body = order.map(function(k){
        var g = groups[k];
        return [k].concat(yis.map(function(c, j){
          if (how[j] === 'first') return g.f[j] === null ? '' : g.f[j];
          if (how[j] === 'count') return g.n;
          if (how[j] === 'average') return g.t[j].n ? Math.round((g.t[j].sum / g.t[j].n) * 100) / 100 : 0;
          return Math.round(g.t[j].sum * 100) / 100;
        }));
      });
      // Category charts read best biggest first. Dates keep their order.
      if (xKind !== 'date' && yis.length === 1) body.sort(function(a, b){ return b[1] - a[1]; });
      var hdrs = [ds.headers[xi]].concat(yis.map(function(c, j){
        return how[j] === 'count' ? 'Number of rows' : how[j] === 'first' ? String(ds.headers[c]) : (how[j] === 'average' ? 'Average ' : 'Total ') + ds.headers[c];
      }));
      aoa = [hdrs].concat(body);
      p.__aggNote = 'Grouped ' + all.length + ' rows into ' + body.length + ' ' + (bucketMonth ? 'months' : 'groups') + ' (' + how.join(', ') + ').';
    } else {
      aoa = [cols.map(function(c){ return ds.headers[c]; })].concat(all.map(function(r){ return cols.map(function(c){ return r[c]; }); }));
    }
    // Money columns get their own symbol, counts stay plain, so Units Sold is never shown as dollars.
    if (!p.number_format){
      var money = yis.map(function(c){ return prof[c] && prof[c].currency; }).filter(Boolean);
      if (money.length === yis.length && money.length){ p.number_format = 'currency'; if (!p.currency_symbol) p.currency_symbol = money[0]; }
      else if (!money.length) p.number_format = 'plain';
    }
    kdgEnsureSection(); kdgEnsureMode('chart');
    var t = document.getElementById('dgTitleInput'); if (t) t.value = '';
    dgOnUploadParsed(aoa, ds.name || 'Table data');
    // Several value columns become a grouped chart on their own. A single one honours the type asked for.
    var type = p.chart_type, notes = [];
    if (type){
      var r = kdgSetType(type);
      if (r && r.say) notes.push(r.say);
    }
    var style = Object.assign({}, p); delete style.x_column; delete style.y_columns; delete style.chart_type; delete style.filtered_only; delete style.aggregate; delete style.__aggNote;
    kdgApplyStyle(style, notes);
    dgRender();
    // dgMaybeSuggestMultiChart may have opened its "how do you want this charted" popup, the person already told us.
    try { if (typeof dgDismissMultiSuggest === 'function') dgDismissMultiSuggest(); } catch (e) {}
    if (typeof dgSaveCurrentToHistory === 'function') dgSaveCurrentToHistory();
    var plotted = (dgState.rows || []).length;
    var capNote = (dgUploadParsed && dgUploadParsed.rows && dgUploadParsed.rows.length > 40) ? 'The table has ' + dgUploadParsed.rows.length + ' rows, so the chart shows the first 40 to stay readable.' : '';
    var msg = [p.__aggNote, capNote].concat(notes).filter(Boolean).join(' ');
    return msg ? { say: msg } : null;
  }

  function kdgRound(n){ return (typeof n === 'number' && isFinite(n)) ? Math.round(n * 100) / 100 : n; }

  // ═══════════════════════════════════════════════════════════════════════
  // DATA ARRANGEMENT ANALYSIS (read only). Kadessa answers "which category earns most", "are
  // discounts hurting profit", "which months grew" by computing over EVERY row of the open table
  // and posting the answer in chat. It never edits the table and never leaves Data Arrangement.
  // ═══════════════════════════════════════════════════════════════════════
  function kdaCur(prof, ci){
    var c = prof[ci] || {};
    if (c.currency) return c.currency;
    return /\bINR\b|rupee/i.test(String(c.header || '')) ? '\u20b9' : '';
  }
  function kdaMoney(n, cur){
    var a = Math.abs(n), t;
    if (a >= 1000) t = Math.round(a).toLocaleString('en-IN');
    else t = String(Math.round(a * 100) / 100);
    return (n < 0 ? '-' : '') + (cur || '') + t;
  }
  function kdaPct(x){ return (Math.round(x * 10) / 10) + '%'; }
  function kdaMonthLabel(key){
    var m = key.split('-');
    return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[1]) - 1] + ' ' + m[0];
  }
  function kdaCol(headers, name, label){
    var i = kdgFindCol(headers, name);
    if (i === -1) throw new Error('I could not find a column called "' + name + '" for ' + label + '. The columns are: ' + headers.slice(0, 20).join(', '));
    return i;
  }
  // Sum / count / average of one measure for each value of one label column.
  function kdaGroup(rows, gi, mi){
    var map = {}, order = [];
    rows.forEach(function(r){
      var k = String(r[gi] == null ? '' : r[gi]).trim();
      if (!k) return;
      // mi < 0 means "no number column": every row counts as 1, so the answer is a row count.
      var v = mi < 0 ? 1 : daFilterNum(r[mi]);
      if (isNaN(v)) return;
      if (!map[k]){ map[k] = { k: k, sum: 0, n: 0 }; order.push(k); }
      map[k].sum += v; map[k].n++;
    });
    return order.map(function(k){ var g = map[k]; g.avg = g.n ? g.sum / g.n : 0; return g; });
  }
  function kdaAnalyseGroup(rows, headers, prof, a){
    var gi = kdaCol(headers, a.group_by, 'the group');
    var how = String(a.agg || '').toLowerCase();
    // No measure given (a leads list, survey answers, a table with no number column), or the
    // measure is not a real column and the ask is a count: count the rows in each group.
    var wantsMeasure = !!(a.measure && String(a.measure).trim() && !/^(undefined|null|none)$/i.test(String(a.measure).trim()));
    var mi = -1;
    if (wantsMeasure && how !== 'count') mi = kdaCol(headers, a.measure, 'the measure');
    // Counting rows never needs a number column, so a count ignores the measure (it may be text).
    if (mi < 0 || how === 'count') { mi = -1; how = 'count'; }
    if (how !== 'sum' && how !== 'average' && how !== 'count') how = (prof[mi] && prof[mi].combine) || 'sum';
    var list = kdaGroup(rows, gi, mi);
    if (!list.length) return null;
    var val = function(g){ return how === 'count' ? g.n : (how === 'average' ? g.avg : g.sum); };
    list.sort(function(x, y){ return val(y) - val(x); });
    var cur = how === 'count' ? '' : kdaCur(prof, mi);
    var total = list.reduce(function(t, g){ return t + val(g); }, 0);
    var top = Math.max(1, Math.min(Number(a.top) || 5, 8));
    var out = [(mi < 0 ? 'Rows' : headers[mi]) + ' by ' + headers[gi] + ' (' + (how === 'count' ? 'number of rows' : how === 'average' ? 'average' : 'total') + '):'];
    list.slice(0, top).forEach(function(g){
      out.push('- ' + g.k + ': ' + kdaMoney(val(g), cur) + (how === 'sum' && total > 0 ? ' (' + kdaPct(val(g) / total * 100) + ')' : ''));
    });
    if (list.length > top){ var lo = list[list.length - 1]; out.push('- Lowest: ' + lo.k + ' at ' + kdaMoney(val(lo), cur)); }
    return out.join('\n');
  }
  function kdaAnalyseTrend(rows, headers, prof, a){
    var di = kdaCol(headers, a.date_column, 'the date'), mi = kdaCol(headers, a.measure, 'the measure');
    var how = String(a.agg || '').toLowerCase();
    if (how !== 'sum' && how !== 'average' && how !== 'count') how = (prof[mi] && prof[mi].combine) || 'sum';
    var map = {};
    rows.forEach(function(r){
      var ms = daFilterDateMs(r[di]); if (isNaN(ms)) return;
      var v = daFilterNum(r[mi]); if (isNaN(v)) return;
      var d = new Date(ms), k = d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2);
      if (!map[k]) map[k] = { sum: 0, n: 0 };
      map[k].sum += v; map[k].n++;
    });
    var keys = Object.keys(map).sort();
    if (keys.length < 2) return null;
    var vals = keys.map(function(k){ return how === 'average' ? map[k].sum / map[k].n : (how === 'count' ? map[k].n : map[k].sum); });
    var cur = how === 'count' ? '' : kdaCur(prof, mi);
    var bi = 0, wi = 0, up = null, dn = null;
    vals.forEach(function(v, i){
      if (v > vals[bi]) bi = i;
      if (v < vals[wi]) wi = i;
      if (i > 0){
        var ch = vals[i] - vals[i - 1];
        if (!up || ch > up.ch) up = { ch: ch, i: i };
        if (!dn || ch < dn.ch) dn = { ch: ch, i: i };
      }
    });
    var half = Math.floor(vals.length / 2);
    var avg = function(arr){ return arr.reduce(function(t, x){ return t + x; }, 0) / arr.length; };
    var first = avg(vals.slice(0, half)), second = avg(vals.slice(vals.length - half));
    var out = [headers[mi] + ' by month, ' + kdaMonthLabel(keys[0]) + ' to ' + kdaMonthLabel(keys[keys.length - 1]) + ':'];
    out.push('- Best month: ' + kdaMonthLabel(keys[bi]) + ' at ' + kdaMoney(vals[bi], cur));
    out.push('- Weakest month: ' + kdaMonthLabel(keys[wi]) + ' at ' + kdaMoney(vals[wi], cur));
    if (up && up.ch > 0) out.push('- Biggest jump: into ' + kdaMonthLabel(keys[up.i]) + ' (+' + kdaMoney(up.ch, cur) + ')');
    if (dn && dn.ch < 0) out.push('- Biggest drop: into ' + kdaMonthLabel(keys[dn.i]) + ' (' + kdaMoney(dn.ch, cur) + ')');
    if (first > 0){
      var g = (second - first) / first * 100;
      out.push('- Overall: the later months average ' + kdaPct(Math.abs(g)) + (g >= 0 ? ' higher' : ' lower') + ' than the earlier months, so it is ' + (Math.abs(g) < 3 ? 'roughly flat' : g > 0 ? 'growing' : 'declining') + '.');
    }
    return out.join('\n');
  }
  function kdaAnalyseRelation(rows, headers, prof, a){
    var xi = kdaCol(headers, a.x_column, 'the first column'), yi = kdaCol(headers, a.y_column, 'the second column');
    var pts = [];
    rows.forEach(function(r){
      var x = daFilterNum(r[xi]), y = daFilterNum(r[yi]);
      if (!isNaN(x) && !isNaN(y)) pts.push([x, y]);
    });
    if (pts.length < 8) return null;
    var n = pts.length, mx = 0, my = 0;
    pts.forEach(function(q){ mx += q[0]; my += q[1]; }); mx /= n; my /= n;
    var sxy = 0, sxx = 0, syy = 0;
    pts.forEach(function(q){ sxy += (q[0] - mx) * (q[1] - my); sxx += (q[0] - mx) * (q[0] - mx); syy += (q[1] - my) * (q[1] - my); });
    var r = (sxx > 0 && syy > 0) ? sxy / Math.sqrt(sxx * syy) : 0;
    var distinct = {}; pts.forEach(function(q){ distinct[q[0]] = 1; });
    var dk = Object.keys(distinct).map(Number).sort(function(p1, p2){ return p1 - p2; });
    var buckets = [];
    if (dk.length >= 2 && dk.length <= 6){
      dk.forEach(function(v){ buckets.push({ label: String(v), lo: v, hi: v, sum: 0, n: 0 }); });
    } else {
      var sorted = pts.map(function(q){ return q[0]; }).sort(function(p1, p2){ return p1 - p2; });
      var edges = [sorted[0], sorted[Math.floor(n / 4)], sorted[Math.floor(n / 2)], sorted[Math.floor(3 * n / 4)], sorted[n - 1]];
      for (var b = 0; b < 4; b++) if (b === 0 || edges[b] > edges[b - 1]) buckets.push({ label: edges[b] + ' to ' + edges[b + 1], lo: edges[b], hi: edges[b + 1], sum: 0, n: 0 });
      buckets.forEach(function(bk, i){ bk.last = (i === buckets.length - 1); });
    }
    pts.forEach(function(q){
      for (var i = buckets.length - 1; i >= 0; i--){
        var bk = buckets[i];
        if (q[0] >= bk.lo && (q[0] <= bk.hi)){ bk.sum += q[1]; bk.n++; break; }
      }
    });
    var cur = kdaCur(prof, yi);
    var out = ['Average ' + headers[yi] + ' by ' + headers[xi] + ':'];
    buckets.filter(function(bk){ return bk.n; }).forEach(function(bk){
      out.push('- ' + headers[xi] + ' ' + bk.label + ': ' + kdaMoney(bk.sum / bk.n, cur) + ' (' + bk.n + ' rows)');
    });
    var word = Math.abs(r) < 0.1 ? 'no clear link' : (Math.abs(r) < 0.3 ? 'a weak ' : (Math.abs(r) < 0.6 ? 'a moderate ' : 'a strong ')) + (r < 0 ? 'negative link' : 'positive link');
    if (Math.abs(r) < 0.1) word = 'no clear link';
    out.push('- Correlation ' + (Math.round(r * 100) / 100) + ': ' + word + (r <= -0.1 ? ', so a higher ' + headers[xi] + ' goes with a lower ' + headers[yi] + '.' : (r >= 0.1 ? ', so a higher ' + headers[xi] + ' goes with a higher ' + headers[yi] + '.' : '.')));
    return out.join('\n');
  }
  function kdaAnalyseMargin(rows, headers, prof, a){
    var gi = kdaCol(headers, a.group_by, 'the group'), ri = kdaCol(headers, a.revenue_column, 'revenue'), pi = kdaCol(headers, a.profit_column, 'profit');
    var rev = kdaGroup(rows, gi, ri), pro = kdaGroup(rows, gi, pi), pm = {};
    pro.forEach(function(g){ pm[g.k] = g.sum; });
    var list = rev.filter(function(g){ return g.sum > 0 && pm[g.k] !== undefined; }).map(function(g){ return { k: g.k, rev: g.sum, profit: pm[g.k], margin: pm[g.k] / g.sum * 100 }; });
    if (list.length < 3) return null;
    var cur = kdaCur(prof, ri);
    var totRev = list.reduce(function(t, g){ return t + g.rev; }, 0), totPro = list.reduce(function(t, g){ return t + g.profit; }, 0);
    var byRev = list.slice().sort(function(x, y){ return y.rev - x.rev; });
    var byMargin = list.slice().sort(function(x, y){ return x.margin - y.margin; });
    var med = byRev[Math.floor(byRev.length / 2)].rev;
    var lowCut = byMargin[Math.max(0, Math.floor(byMargin.length / 4))].margin;
    var flagged = byRev.filter(function(g){ return g.rev >= med && g.margin <= lowCut; }).slice(0, 5);
    var out = [headers[gi] + ': ' + headers[ri] + ' against ' + headers[pi] + ' (overall margin ' + kdaPct(totPro / totRev * 100) + '):'];
    byRev.slice(0, 5).forEach(function(g){ out.push('- ' + g.k + ': ' + kdaMoney(g.rev, cur) + ' sales, ' + kdaMoney(g.profit, cur) + ' profit, ' + kdaPct(g.margin) + ' margin'); });
    if (flagged.length){
      out.push('High sales but low margin:');
      flagged.forEach(function(g){ out.push('- ' + g.k + ': ' + kdaMoney(g.rev, cur) + ' sales at only ' + kdaPct(g.margin) + ' margin'); });
    } else {
      out.push('No product combines high sales with a clearly low margin.');
    }
    return out.join('\n');
  }
  // One call that answers the usual business questions straight from the column names.
  function kdaAutoPlan(headers, prof){
    var pick = function(re, kinds, skip){
      for (var i = 0; i < headers.length; i++){
        if (skip && skip.indexOf(i) !== -1) continue;
        var c = prof[i]; if (!c || kinds.indexOf(c.kind) === -1) continue;
        if (re.test(String(headers[i]))) return i;
      }
      return -1;
    };
    var plan = [], used = [];
    var rev = pick(/net\s*sales|revenue|sales|turnover|amount|total/i, ['measure']);
    var pro = pick(/profit|net\s*income/i, ['measure']);
    var dis = pick(/discount/i, ['measure']);
    var dat = pick(/date|month|day|time/i, ['date']);
    if (dat === -1) for (var i = 0; i < headers.length; i++) if (prof[i] && prof[i].kind === 'date'){ dat = i; break; }
    var cats = [];
    [/product\s*category|category/i, /city/i, /channel/i, /region/i, /segment/i].forEach(function(re){
      var i = pick(re, ['category', 'text'], cats);
      if (i !== -1 && prof[i].distinct <= 60) cats.push(i);
    });
    var prod = pick(/^product(\s*name)?$|product|item/i, ['category', 'text'], cats);
    if (prod !== -1 && prof[prod].distinct > 80) prod = -1;
    if (rev === -1) {
      // No sales or revenue column (a leads list, survey answers, a task list): the useful read is
      // "how many rows in each group", for up to 4 columns that have a handful of groups.
      var countPlan = [];
      for (var ci = 0; ci < headers.length && countPlan.length < 4; ci++) {
        var pc = prof[ci];
        if (pc && pc.kind === 'category' && pc.distinct >= 2) countPlan.push({ kind: 'group', group_by: headers[ci], agg: 'count' });
      }
      if (countPlan.length) return { plan: countPlan };
      return { plan: [], need: 'a sales or revenue column' };
    }
    cats.slice(0, 4).forEach(function(i){ plan.push({ kind: 'group', group_by: headers[i], measure: headers[rev], agg: 'sum' }); });
    if (prod !== -1 && pro !== -1){
      plan.push({ kind: 'group', group_by: headers[prod], measure: headers[pro], agg: 'sum' });
      plan.push({ kind: 'margin', group_by: headers[prod], revenue_column: headers[rev], profit_column: headers[pro] });
    }
    if (dat !== -1) plan.push({ kind: 'trend', date_column: headers[dat], measure: headers[rev], agg: 'sum' });
    if (dis !== -1 && pro !== -1) plan.push({ kind: 'relation', x_column: headers[dis], y_column: headers[pro] });
    return { plan: plan };
  }
  function kdaAnalyze(p){
    p = p || {};
    var ds = (typeof daGetActive === 'function') ? daGetActive() : null;
    if (!ds || !ds.headers || !ds.headers.length) throw new Error('there is no table open to analyse');
    var all = daComputedRowsForExport(ds);
    var keep = (p.filtered_only === true && typeof kadessaFilteredRowIdxs === 'function') ? kadessaFilteredRowIdxs(ds) : null;
    if (keep) all = keep.map(function(ri){ return all[ri]; });
    if (!all.length) throw new Error('the table has no rows to analyse');
    var prof = kadessaProfileColumns(ds);
    var plan = Array.isArray(p.analyses) ? p.analyses.filter(function(a){ return a && a.kind; }) : [];
    if (!plan.length){
      var auto = kdaAutoPlan(ds.headers, prof);
      if (!auto.plan.length){
        var nums = prof.filter(function(c){ return c.kind === 'measure'; }).map(function(c){ return c.header; });
        return { say: 'I could not spot ' + (auto.need || 'the columns I need') + ' on my own. Tell me which column to measure' + (nums.length ? ' (number columns: ' + nums.slice(0, 10).join(', ') + ')' : '') + ' and what to group by, and I will work it out.' };
      }
      plan = auto.plan;
    }
    var parts = [];
    plan.slice(0, 8).forEach(function(a){
      var txt = null;
      if (a.kind === 'group') txt = kdaAnalyseGroup(all, ds.headers, prof, a);
      else if (a.kind === 'trend') txt = kdaAnalyseTrend(all, ds.headers, prof, a);
      else if (a.kind === 'relation') txt = kdaAnalyseRelation(all, ds.headers, prof, a);
      else if (a.kind === 'margin') txt = kdaAnalyseMargin(all, ds.headers, prof, a);
      if (txt) parts.push(txt);
    });
    if (!parts.length) throw new Error('I could not find enough usable numbers in those columns to analyse');
    return { say: 'Here is what the ' + all.length + ' rows say' + (keep ? ' (filtered rows only)' : '') + ':\n\n' + parts.join('\n\n') };
  }

  // Push charts to the Workspace (PDF Editor). One, some or all Diagrams & Graphs tabs, exactly as asked.
  // The tab logic and the page placement live in js/106 (window.dgTabsKadessa). A flowchart or a map is not a
  // tab chart, so when one of those is what is open it goes across as a picture the same way the Push button does.
  async function kdgPushTabs(p){
    p = p || {};
    var picks = Array.isArray(p.tabs) ? p.tabs : [];
    var which = p.which || (picks.length ? 'pick' : 'open');
    var mode = (typeof dgActiveMode !== 'undefined') ? dgActiveMode : 'chart';
    var inDiagrams = false;
    try { inDiagrams = (typeof unifiedActiveSection === 'function' && unifiedActiveSection() === 'diagrams'); } catch (e) {}
    if (which === 'open' && inDiagrams && (mode === 'flow' || mode === 'map')){
      await dgInsertIntoWorkspace(p.placement === 'one_page' ? 'live' : 'new');
      return null;
    }
    if (!window.dgTabsKadessa) throw new Error('the chart tabs are not ready yet');
    return await window.dgTabsKadessa.push({ which: which, tabs: picks, placement: p.placement });
  }

  // What Kadessa can see about the Diagrams & Graphs panel, so she can describe, critique and edit it.
  function kdgSnapshot(){
    var val = function(id){ var e = document.getElementById(id); return e ? e.value : ''; };
    var chk = function(id){ var e = document.getElementById(id); return !!(e && e.checked); };
    var snap = {
      mode: (typeof dgActiveMode !== 'undefined') ? dgActiveMode : 'chart',
      type: dgState.type,
      title: val('dgTitleInput'), xAxisTitle: val('dgXAxisTitleInput'), yAxisTitle: val('dgYAxisTitleInput'),
      numberFormat: val('dgFormatSelect') || 'plain', currencySymbol: dgState.currencySymbol,
      palette: dgState.paletteScheme, barRadius: dgState.barRadius,
      toggles: { legend: chk('dgLegendToggle'), values: chk('dgValuesToggle'), trendline: chk('dgTrendlineToggle'), growth: chk('dgGrowthToggle'), hologram: chk('dgHologramToggle') },
      notesOnChart: (dgState.texts || []).slice(0, 8).map(function(t){ return t.text; }),
      supportedChartTypes: ['bar', 'grouped', 'line', 'area', 'pie', 'donut', 'stacked', 'hstacked', 'tornado', 'waterfall', 'pareto', 'funnel', '3d-bar', '3d-grouped-bar', '3d-histogram', '3d-scatter', '3d-boxplot']
    };
    try {
      if (snap.mode === 'flow'){
        var code = val('dgFlowInput');
        var err = document.getElementById('dgFlowError');
        snap.flow = { title: val('dgFlowTitleInput'), code: code.slice(0, 3500), codeTruncated: code.length > 3500, error: (err && err.style.display !== 'none') ? err.textContent : '' };
        return snap;
      }
      if (dgUsesGroupedData() && dgState.groupedSeries && dgState.groupedSeries.length){
        snap.categories = dgState.groupedCategories.slice(0, 30);
        snap.series = dgState.groupedSeries.slice(0, 8).map(function(s){
          var tot = s.values.reduce(function(a, b){ return a + (Number(b) || 0); }, 0);
          return { name: s.name, values: s.values.slice(0, 30), total: kdgRound(tot) };
        });
        return snap;
      }
      var rows = (dgState.rows || []).filter(function(r){ return typeof r.value === 'number' && isFinite(r.value); });
      snap.rowCount = rows.length;
      snap.rows = rows.slice(0, 40).map(function(r){ return { label: r.label, value: r.value }; });
      if (rows.length){
        var st = dgComputeStats(rows);
        snap.stats = {
          total: kdgRound(st.total), average: kdgRound(st.avg),
          highest: { label: st.maxLabel, value: kdgRound(st.max) }, lowest: { label: st.minLabel, value: kdgRound(st.min) },
          trend: st.trend, growthPercentFirstToLast: st.growthPct == null ? null : kdgRound(st.growthPct),
          topItemShareOfTotal: st.topShare == null ? null : kdgRound(st.topShare),
          itemsThatMakeUp80Percent: st.vitalFewCount,
          outliers: (st.outliers || []).slice(0, 5).map(function(o){ return o && o.label !== undefined ? o.label : String(o); })
        };
      }
    } catch (e) { snap.snapshotError = String(e && e.message || e).slice(0, 120); }
    return snap;
  }


  // ── Build 301: data-type awareness ──────────────────────────────────────
  // Classifies every column of a table (date / category / id / measure / text) so Kadessa can pick a chart that fits.
  var KDG_NONADD = /price|rate|score|rating|margin|percent|%|average|avg|age\b|discount|ratio|share/i;
  function kdgCurrencyOf(h, vals){
    var m = String(h || '').match(/[₹$€£¥]/); if (m) return m[0];
    for (var i = 0; i < vals.length && i < 40; i++){ var q = String(vals[i]).match(/[₹$€£¥]/); if (q) return q[0]; }
    return '';
  }
  function kdgIsDateStr(v){
    var t = String(v).trim();
    if (!t || /^\d+(\.\d+)?$/.test(t)) return false;
    if (/^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(t) || /^\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}$/.test(t)) return true;
    if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ -,]*(\d{1,2}[ ,-]*)?\d{2,4}$/i.test(t)) return true;
    return false;
  }
  function kadessaProfileColumns(ds){
    var rows = ds.rows || [];
    return (ds.headers || []).map(function(h, ci){
      var vals = [], nums = [], dates = 0, uniq = {};
      for (var ri = 0; ri < rows.length; ri++){
        var v = rows[ri][ci];
        if (typeof v === 'string' && v.trim().charAt(0) === '=' && typeof daFormulaDisplayValue === 'function') v = daFormulaDisplayValue(ds, ri, ci).display;
        if (v === '' || v === null || v === undefined) continue;
        vals.push(v);
        var n = daFilterNum(v);
        if (!isNaN(n) && String(v).trim() !== '') nums.push(n);
        if (kdgIsDateStr(v)) dates++;
        uniq[String(v).trim()] = 1;
      }
      var cnt = vals.length, distinct = Object.keys(uniq).length;
      var col = { header: h, colIdx: ci, distinct: distinct, filled: cnt };
      if (!cnt){ col.kind = 'empty'; return col; }
      if (dates / cnt > 0.7) col.kind = 'date';
      else if (nums.length / cnt > 0.7){
        col.kind = 'measure';
        col.combine = KDG_NONADD.test(String(h)) ? 'average' : 'sum';
        col.min = Math.min.apply(null, nums); col.max = Math.max.apply(null, nums);
        var cur = kdgCurrencyOf(h, vals); if (cur) col.currency = cur;
        var isInt = nums.every(function(x){ return Math.round(x) === x; });
        if (!cur && isInt) col.looksLikeCount = true;
        if (/(^|\W)(id|no|number|code|sku)(\W|$)/i.test(String(h)) && distinct === cnt){ col.kind = 'identifier'; delete col.combine; }
      } else {
        if (/(^|\W)(id|no|number|code|sku|email)(\W|$)/i.test(String(h)) || (distinct === cnt && cnt > 8)) col.kind = 'identifier';
        else if (distinct <= Math.max(12, Math.round(cnt * 0.3))) col.kind = 'category';
        else col.kind = 'text';
      }
      return col;
    });
  }

  function kadessaDgDecorate(c){
    try {
      if (!c || typeof c !== 'object') return c;
      c.dgHands = true; // tells the Worker this client has the Diagrams & Graphs hands
      c.daTextView = true; // tells the Worker this client has Wrap Text (da_set_text_display)
      c.daAnalyze = true; // tells the Worker this client can analyse the open table in chat (da_analyze)
      c.daSummaries = true; // tells the Worker this client can add summary columns (da_add_summary)
      c.daTableNotes = true; // tells the Worker this client can remember what the person says about each table (da_remember_tables)
      c.mfEditHands = true; // tells the Worker this client can change questions already in a form (mf_edit_fields, js/110)
      c.daTabsHands = true; // tells the Worker this client can rename and reorder the Data Arrangement table tabs (da_rename_tab, da_move_tab)
      // The table tabs in the order on screen (n, name, open, pair, rows, columns), from any panel. js/108.
      try { if (window.daTabsKadessa){ var ovd = window.daTabsKadessa.overview(); if (ovd && ovd.count) c.daTabs = ovd; } } catch (e) { console.warn('[Kadessa] table tabs overview failed', e); }
      c.workstyle = true; // tells the Worker this client can save work styles (workstyle_save, workstyle_list)
      c.dgTabsPush = true; // tells the Worker this client can push chart tabs to the Workspace (dg_push_tabs)
      c.moduleSuggest = !!window.kadessaSuggest; // tells the Worker this client can draw tool suggestions as thumbnail cards (suggest_modules, js/112)
      // Every chart tab, from any panel: its number, name, whether it is open and what charts it holds.
      try { if (window.dgTabsKadessa){ var ovt = window.dgTabsKadessa.overview(); if (ovt && ovt.count) c.dgTabs = ovt; } } catch (e) { console.warn('[Kadessa] chart tabs overview failed', e); }
      try { var dsT = (typeof daGetActive === 'function') ? daGetActive() : null; if (dsT && dsT.headers && dsT.headers.length) c.openTable = { name: dsT.name, rowCount: (dsT.rows || []).length, columns: kadessaProfileColumns(dsT).slice(0, 30) }; } catch (e) {}
      // Every tab, not just the open one: what each table is, which columns share values, which tables read from
      // which, and what the person already told her (js/76-da-table-relations.js). Only while in Data Arrangement.
      if (c.activePanel === 'Data Arrangement' && typeof daRelationsContext === 'function'){
        try { var rel = daRelationsContext(); if (rel) c.workspaceTables = rel; } catch (e) { console.warn('[Kadessa] table relations failed', e); }
      }
      if (c.activePanel === 'Diagrams & Graphs') c.diagram = kdgSnapshot();
      if (c.activePanel === 'Data Arrangement' && typeof daSelection !== 'undefined' && typeof daGetActive === 'function'){
        var dsx = daGetActive(), sel = [];
        if (dsx && daSelection.cols && daSelection.cols.size){
          Array.from(daSelection.cols).sort(function(a, b){ return a - b; }).forEach(function(ci){ if (dsx.headers[ci] !== undefined) sel.push(dsx.headers[ci]); });
        }
        if (dsx && daSelection.cellRanges && daSelection.cellRanges.length){
          daSelection.cellRanges.forEach(function(rg){
            var a = Math.min(rg.c1, rg.c2), b = Math.max(rg.c1, rg.c2);
            for (var ci = a; ci <= b; ci++){ var nm = dsx.headers[ci]; if (nm !== undefined && sel.indexOf(nm) === -1) sel.push(nm); }
          });
        }
        if (sel.length) c.selectedColumns = sel.slice(0, 10); // "these 2 columns" means these
      }
    } catch (e) { console.warn('[Kadessa] diagram snapshot failed', e); }
    return c;
  }

  function getKadessaContext(){ return kadessaDgDecorate(getKadessaContextBase()); }

  // ─── v67: FORM LOOK (Flow style + templates), chosen by Kadessa from the business ───
  // The model normally names the template itself (it reads the business and the audience). This scorer is the safety net for
  // template "auto" and for a business hint with no template: it scores the words of the business / title / description /
  // question labels against each template's mood, and a serious-sounding business is never given a loud template.
  // Ids must match MF_TEMPLATES in js/74-make-forms-templates.js.
  const KMF_LOOK_WORDS = [
    // quiz and fun looks first, so they win ties against the mood rows (ids must match js/74 too)
    ['chalk',    /quiz.*(school|class|student)|(school|class|student|tuition|coaching).*quiz|classroom|teacher|exam prep|mock test|homework|worksheet/],
    ['arcade',   /quiz.*(tech|code|coding|developer|gaming|gamer|geek|anime)|(tech|code|coding|developer|gaming|gamer|geek|anime).*quiz|retro|arcade|8.?bit|pixel/],
    ['cinema',   /launch|premiere|demo request|book a demo|waitlist|wait list|keynote|cinematic|movie night|film|reveal/],
    ['thresh',   /real estate|property|architect|interior|luxury|premium|boutique|concierge|membership|private client|consult|enquiry|inquiry|invite only|vip/],
    ['tess',     /ai\b|artificial|software|saas|app launch|startup|hackathon|science|research lab|futur|robot|quantum|deep tech/],
    ['hyper',    /analytics|cyber|security|crypto|web3|blockchain|developer|dev tool|\bapi\b|data team|engineering/],
    ['dream',    /wellness|spa\b|beauty|salon|wedding|yoga|meditat|mindful|therap|coach|dream|music|artist|creative|studio|event|photograph/],
    ['comic',    /meme|giveaway|campus|college fest|freshers|teen|social media contest|roast|poll|would you rather/],
    ['popquiz',  /quiz|personality|knowledge test|which .* are you|brain teaser|riddle|how well do you know/],
    ['slate',    /law|legal|advoc|attorney|account|audit|tax|consult|corporate|hr\b|human resource|recruit|hiring|real estate|property|broker|agency|b2b|compliance|kyc|insurance agent|professional/],
    ['monsoon',  /insur|bank|loan|credit|finance|universit|college|utility|complaint|grievance|trust|nbfc|mutual fund/],
    ['mint',     /clinic|dental|dentist|doctor|hospital|pharma|health|medical|physio|wellness|spa\b|skin|dermat|hygiene|organic|nurs/],
    ['arctic',   /school|education|tuition|coaching|research|academy|study|science lab|ice cream|winter|clean/],
    ['lavender', /yoga|meditat|therap|counsel|mindful|bakery|baker|tutor|salon|calm|care\b|daycare|nursery/],
    ['rose',     /wedding|bridal|bride|florist|flower|beauty|makeup|boutique|baby shower|engagement|mehendi|women/],
    ['royal',    /luxury|fashion|designer|couture|gala|premium salon|atelier|saree|lehenga/],
    ['gold',     /jewel|gold|diamond|award|wealth|high.?end|premium member|invest|private bank/],
    ['sunset',   /restaurant|cafe|coffee|food|catering|kitchen|bar\b|pub|diner|festival|travel blog|lifestyle|menu|chef|dhaba/],
    ['coral',    /hotel|resort|beach|tourism|hospitality|homestay|villa|holiday|guest house|booking stay/],
    ['ocean',    /ship|logistic|cargo|marine|water|fishing|transport|courier|delivery|freight|travel|tour/],
    ['forest',   /ngo|charity|eco|farm|agri|garden|nature|sustain|green|environment|volunteer|plant|nursery plants|outdoor|trek/],
    ['ember',    /gym|fitness|crossfit|sport|marathon|tournament|league|boxing|martial|bbq|grill|motor|bike|racing|competition/],
    ['candy',    /kid|child|birthday|party|toy|playgroup|school fun|carnival|baby|celebrat|fun day/],
    ['citrus',   /juice|smoothie|summer camp|youth|campaign|promo|giveaway|contest|retail|fresh|shop/],
    ['cyber',    /cyber|security|\bit\b|software|saas|developer|telecom|network|tech support|helpdesk|server|app\b|devops/],
    ['neongrid', /gaming|gamer|esport|hackathon|bootcamp|coding|crypto|web3|lan party/],
    ['cosmos',   /music|concert|band|dj\b|art\b|gallery|studio|creative|astronom|science|film|photograph|theatre|dance/],
    ['midnight', /conference|meetup|launch|night|summit|expo|premium event|networking|after.?party|webinar/],
  ];
  const KMF_SERIOUS = /law|legal|advoc|account|audit|tax|bank|loan|finance|insur|medical|clinic|hospital|doctor|health|hr\b|recruit|hiring|complaint|grievance|compliance|kyc|government|court/;
  const KMF_LOUD = ['neongrid', 'candy', 'ember', 'cyber', 'arcade', 'chalk', 'popquiz', 'comic', 'cinema', 'tess', 'hyper'];
  function kmfPickTemplate(text){
    const t = String(text || '').toLowerCase();
    let best = null, bestN = 0;
    KMF_LOOK_WORDS.forEach(function(row){
      const m = t.match(new RegExp('\\b(?:' + row[1].source + ')', 'g')); // word start only, so membership is not ship
      const n = m ? m.length : 0;
      if (n > bestN){ best = row[0]; bestN = n; } // earlier rows win ties
    });
    if (best && KMF_SERIOUS.test(t) && KMF_LOUD.indexOf(best) !== -1) best = 'slate';
    return best || (KMF_SERIOUS.test(t) ? 'slate' : 'aurora');
  }
  // Applies a look to the OPEN form. Returns a short plain line saying what was chosen (Kadessa posts it).
  // v70: tidy the choices Kadessa sends for an MCQ or dropdown. Trim, drop blanks and repeats, cap at 12 choices of 60 characters.
  // Fewer than 2 usable choices returns null so the field keeps its default placeholders.
  function kmfCleanOptions(list){
    if (!Array.isArray(list)) return null;
    const seen = {};
    const out = [];
    for (let i = 0; i < list.length && out.length < 12; i++){
      let t = String(list[i] == null ? '' : list[i]).replace(/\s+/g, ' ').trim();
      if (!t) continue;
      if (t.length > 60) t = t.slice(0, 60).trim();
      const k = t.toLowerCase();
      if (seen[k]) continue;
      seen[k] = true;
      out.push(t);
    }
    return out.length >= 2 ? out : null;
  }

  // Brand Kit logo (and its matching accent) on a form Kadessa just made, when she follows the Brand Kit.
  // Runs BEFORE her own look is applied, so a look she chooses on purpose still wins. Returns a promise or null.
  function kmfBrandKitLogo(f){
    try {
      if (!f || f.logoDataUrl || typeof bkActive !== 'function' || !bkActive('kadessa')) return null;
      const kit = bkLoad();
      if (!kit || !kit.logo) return null;
      return mfSetLogoFromDataUrl(kit.logo).catch(function(){ /* a bad saved logo must not stop the form */ });
    } catch (e) { return null; }
  }

  function kmfApplyLook(f, look){
    const p = look || {};
    if (!f) throw new Error('no form is open to style');
    const guidedNow = f.formStyle === 'guided';
    let tid = (typeof p.template === 'string') ? p.template : undefined;
    const words = [p.business, f.title, f.desc, (f.fields || []).slice(0, 12).map(function(x){ return x && x.label; }).join(' ')].join(' ');
    const wantsGuided = p.style === 'guided' || (p.style !== 'standard' && (guidedNow || (tid && tid !== 'none')));
    if (tid === 'auto' || (tid === undefined && p.business && wantsGuided)) tid = kmfPickTemplate(words);
    if (tid && tid !== 'none' && !mfGetTemplateById(tid)) throw new Error('unknown form template "' + tid + '"');
    let style = p.style;
    if (!style && tid && tid !== 'none') style = 'guided';
    if (style && typeof mfSetFormStyle === 'function') mfSetFormStyle(style);
    const nowGuided = f.formStyle === 'guided';
    if (tid !== undefined && nowGuided && typeof mfTplSet === 'function') mfTplSet(tid === 'none' ? '' : tid);
    if (typeof p.animation === 'boolean') f.tplAnim = p.animation;
    if (typeof p.match_logo === 'boolean') f.tplAdapt = p.match_logo;
    if (p.accent && /^#[0-9a-f]{6}$/i.test(p.accent) && typeof mfSetAccentColor === 'function') mfSetAccentColor(p.accent);
    mfTouch(f);
    if (typeof mfLookSync === 'function') mfLookSync();
    if (typeof mfRenderPreview === 'function') mfRenderPreview();
    if (typeof mfGdSync === 'function') mfGdSync();
    const t = f.formTemplate ? mfGetTemplateById(f.formTemplate) : null;
    const bits = [];
    bits.push(nowGuided ? 'Flow style' : 'Standard style');
    if (nowGuided) bits.push(t ? 'the ' + t.name + ' look' : 'your brand colour');
    if (nowGuided && f.tplAnim === false) bits.push('calm, no motion');
    let say = 'Look set: ' + bits.join(', ') + '.';
    if (f.publishedId) say += ' Press Update Link and share the new link so the change shows up.';
    return { say: say };
  }
  function mfGetTemplateById(id){
    if (typeof mfTplGet === 'function') return mfTplGet(id);
    return (window.MF_TEMPLATES || []).filter(function(t){ return t.id === id; })[0] || null;
  }

  const KADESSA_ACTIONS = {
    da_add_row:        { risk: 'safe',    run: function(){ daEnsureVisible(); daAddRow(); }, label: function(){ return 'Add a new row.'; } },
    da_add_column:     { risk: 'safe',    run: function(){ daEnsureVisible(); daAddColumn(); }, label: function(){ return 'Add a new column.'; } },
    da_update_cell:    { risk: 'safe',    run: function(p){ daEnsureVisible(); daUpdateCell(p.rowIdx, p.colIdx, String(p.value)); }, label: function(p){ return 'Set cell (row ' + (p.rowIdx+1) + ', col ' + (p.colIdx+1) + ') to "' + p.value + '".'; } },
    da_delete_row:     { risk: 'confirm', run: function(p){ daEnsureVisible(); daDeleteRow(p.rowIdx); }, label: function(p){ return 'Delete row ' + (p.rowIdx+1) + '. This can be undone with Ctrl+Z.'; } },
    da_delete_column:  { risk: 'confirm', run: function(p){ daEnsureVisible(); daDeleteColumn(p.colIdx); }, label: function(p){ return 'Delete column ' + (p.colIdx+1) + '. This can be undone with Ctrl+Z.'; } },

    // Color-tag actions -- the same feature as the manual Highlight button
    // (see daSaveHighlightModal / daOpenHighlightModal above), just driven
    // by indices Kadessa works out from the conversation + context.headers
    // instead of a live row/column/cell drag-selection in the UI. All three
    // write straight into ds.rowHighlights/colHighlights/cellHighlights and
    // reuse daPersist + daRenderTable so a Kadessa-applied highlight looks and
    // syncs (Yjs) exactly like one applied by hand. color is a plain name
    // (yellow/green/blue/purple/red/gray) resolved via DA_HIGHLIGHT_COLOR_NAMES
    // rather than a hex code, so the model never has to guess a swatch value;
    // an unrecognized name quietly falls back to yellow rather than failing
    // the whole call over a color typo. tag is optional, shown in the
    // summary strip above the table, same as typing one into the modal.
    da_highlight_rows: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        const rowIdxs = Array.isArray(p.rowIdxs) ? p.rowIdxs : [];
        if (!rowIdxs.length) throw new Error('no rows given to highlight');
        const bad = rowIdxs.some(function(ri){ return ri < 0 || ri >= ds.rows.length; });
        if (bad) throw new Error('one of those row numbers is outside the table');
        const color = DA_HIGHLIGHT_COLOR_NAMES[String(p.color || 'yellow').toLowerCase()] || DA_HIGHLIGHT_COLOR_NAMES.yellow;
        const entry = { color: color, tag: p.tag || '' };
        rowIdxs.forEach(function(ri){ ds.rowHighlights[ri] = entry; });
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const n = Array.isArray(p.rowIdxs) ? p.rowIdxs.length : 0;
        return 'Highlight ' + n + ' row' + (n === 1 ? '' : 's') + ' in ' + (p.color || 'yellow') + (p.tag ? ', tagged "' + p.tag + '"' : '') + '.';
      }
    },
    da_highlight_columns: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        const colIdxs = Array.isArray(p.colIdxs) ? p.colIdxs : [];
        if (!colIdxs.length) throw new Error('no columns given to highlight');
        const bad = colIdxs.some(function(ci){ return ci < 0 || ci >= ds.headers.length; });
        if (bad) throw new Error('one of those columns is outside the table');
        const color = DA_HIGHLIGHT_COLOR_NAMES[String(p.color || 'yellow').toLowerCase()] || DA_HIGHLIGHT_COLOR_NAMES.yellow;
        const entry = { color: color, tag: p.tag || '' };
        colIdxs.forEach(function(ci){ ds.colHighlights[ci] = entry; });
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const n = Array.isArray(p.colIdxs) ? p.colIdxs.length : 0;
        return 'Highlight ' + n + ' column' + (n === 1 ? '' : 's') + ' in ' + (p.color || 'yellow') + (p.tag ? ', tagged "' + p.tag + '"' : '') + '.';
      }
    },
    // Individual cells, given as an explicit {rowIdx, colIdx} list rather
    // than a range -- this is the one shape the manual modal CAN'T do in a
    // single step for non-rectangular picks (e.g. "highlight row 2's Status
    // cell and row 9's Status cell"), so it's worth its own param shape
    // instead of forcing everything through a rectangular r1/c1/r2/c2 box.
    da_highlight_cells: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        const cells = Array.isArray(p.cells) ? p.cells : [];
        if (!cells.length) throw new Error('no cells given to highlight');
        const bad = cells.some(function(c){ return c.rowIdx < 0 || c.rowIdx >= ds.rows.length || c.colIdx < 0 || c.colIdx >= ds.headers.length; });
        if (bad) throw new Error('one of those cells is outside the table');
        const color = DA_HIGHLIGHT_COLOR_NAMES[String(p.color || 'yellow').toLowerCase()] || DA_HIGHLIGHT_COLOR_NAMES.yellow;
        const entry = { color: color, tag: p.tag || '' };
        cells.forEach(function(c){ ds.cellHighlights[c.rowIdx + '_' + c.colIdx] = entry; });
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const n = Array.isArray(p.cells) ? p.cells.length : 0;
        return 'Highlight ' + n + ' cell' + (n === 1 ? '' : 's') + ' in ' + (p.color || 'yellow') + (p.tag ? ', tagged "' + p.tag + '"' : '') + '.';
      }
    },
    // The two actions above need Kadessa to already know the exact rows/cells
    // to hit -- fine for "highlight row 3" but useless for "mark important
    // values" on any table bigger than the ~15-row sample she's given in
    // getKadessaContext (see the dataarrange branch there). These two instead
    // take a RULE and get evaluated locally against ds.rows in full, so
    // Kadessa can act on a 500-row table exactly as well as a 5-row one --
    // she doesn't need to see every row, just decide the condition.
    //
    // Formula cells are compared by their COMPUTED display value (via
    // daFormulaDisplayValue), not the raw "=SUM(...)" text, so a rule like
    // "values over 10000" matches what the user actually sees in the cell.
    da_highlight_by_condition: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        const colIdx = Number(p.colIdx);
        if (!(colIdx >= 0 && colIdx < ds.headers.length)) throw new Error('that column is outside the table');
        const op = String(p.operator || '').toLowerCase();
        const color = DA_HIGHLIGHT_COLOR_NAMES[String(p.color || 'yellow').toLowerCase()] || DA_HIGHLIGHT_COLOR_NAMES.yellow;
        const entry = { color: color, tag: p.tag || '' };
        // Build 299: a rule match marks the WHOLE row unless scope is 'cell'.
        const wholeRow = String(p.scope || 'row').toLowerCase() !== 'cell';
        const isNumericOp = ['>', '>=', '<', '<='].includes(op);
        let hits = 0;
        ds.rows.forEach(function(row, ri){
          let cell = row[colIdx];
          if (typeof cell === 'string' && cell.trim().startsWith('=')) {
            cell = daFormulaDisplayValue(ds, ri, colIdx).display;
          }
          let matched = false;
          if (isNumericOp) {
            const num = daFilterNum(cell);
            if (!isNaN(num)) {
              let target = daFilterNum(String(p.value));
              if (isNaN(target)) target = Number(p.value);
              if (op === '>') matched = num > target;
              else if (op === '>=') matched = num >= target;
              else if (op === '<') matched = num < target;
              else if (op === '<=') matched = num <= target;
            }
          } else if (op === '==' || op === 'equals') {
            matched = String(cell ?? '').trim().toLowerCase() === String(p.value ?? '').trim().toLowerCase();
          } else if (op === '!=' || op === 'not_equals') {
            matched = String(cell ?? '').trim().toLowerCase() !== String(p.value ?? '').trim().toLowerCase();
          } else if (op === 'contains') {
            matched = String(cell ?? '').toLowerCase().includes(String(p.value ?? '').toLowerCase());
          } else if (op === 'empty') {
            matched = (cell === '' || cell === null || cell === undefined);
          } else if (op === 'not_empty') {
            matched = !(cell === '' || cell === null || cell === undefined);
          } else {
            throw new Error('"' + op + '" is not a comparison I understand');
          }
          if (matched) { if (wholeRow) ds.rowHighlights[ri] = entry; else ds.cellHighlights[ri + '_' + colIdx] = entry; hits++; }
        });
        if (!hits) throw new Error('nothing in that column matched');
        daPersist();
        daRenderTable();
      },
      label: function(p){
        return 'Highlight ' + (String(p.scope || 'row').toLowerCase() === 'cell' ? 'every cell' : 'every whole row') + ' where column ' + (p.colIdx + 1) + ' ' + p.operator + ' ' + p.value + ', in ' + (p.color || 'yellow') + '.';
      }
    },
    // "Mark the top 5 values" / "flag the 3 lowest" -- also a whole-column
    // scan, so it needs the same full-dataset pass rather than the sample.
    // Non-numeric cells in the column are simply skipped when ranking.
    da_highlight_top_bottom: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        const colIdx = Number(p.colIdx);
        if (!(colIdx >= 0 && colIdx < ds.headers.length)) throw new Error('that column is outside the table');
        const n = Math.max(1, Number(p.count) || 1);
        const which = (p.which === 'bottom') ? 'bottom' : 'top';
        const color = DA_HIGHLIGHT_COLOR_NAMES[String(p.color || 'yellow').toLowerCase()] || DA_HIGHLIGHT_COLOR_NAMES.yellow;
        const entry = { color: color, tag: p.tag || '' };
        const wholeRow = String(p.scope || 'row').toLowerCase() !== 'cell';
        const scored = [];
        ds.rows.forEach(function(row, ri){
          let cell = row[colIdx];
          if (typeof cell === 'string' && cell.trim().startsWith('=')) {
            cell = daFormulaDisplayValue(ds, ri, colIdx).display;
          }
          const num = daFilterNum(cell);
          if (!isNaN(num)) scored.push({ ri: ri, num: num });
        });
        if (!scored.length) throw new Error('that column has no numeric values to rank');
        scored.sort(function(a, b){ return which === 'top' ? b.num - a.num : a.num - b.num; });
        scored.slice(0, n).forEach(function(s){ if (wholeRow) ds.rowHighlights[s.ri] = entry; else ds.cellHighlights[s.ri + '_' + colIdx] = entry; });
        daPersist();
        daRenderTable();
      },
      label: function(p){
        return 'Highlight the ' + (Math.max(1, Number(p.count) || 1)) + ' ' + (p.which === 'bottom' ? 'lowest' : 'highest') + ' value' + (Number(p.count) === 1 ? '' : 's') + ' in column ' + (p.colIdx + 1) + ', in ' + (p.color || 'yellow') + '.';
      }
    },


    // shapes as the actions above, all in one call -- "remove the highlight
    // from row 3 and the Status column" is one tool call, not two.
    da_remove_highlight: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureHighlightStore(ds);
        (Array.isArray(p.rowIdxs) ? p.rowIdxs : []).forEach(function(ri){ delete ds.rowHighlights[ri]; });
        (Array.isArray(p.colIdxs) ? p.colIdxs : []).forEach(function(ci){ delete ds.colHighlights[ci]; });
        (Array.isArray(p.cells) ? p.cells : []).forEach(function(c){ delete ds.cellHighlights[c.rowIdx + '_' + c.colIdx]; });
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const parts = [];
        const rowIdxs = Array.isArray(p.rowIdxs) ? p.rowIdxs : [];
        const colIdxs = Array.isArray(p.colIdxs) ? p.colIdxs : [];
        const cells = Array.isArray(p.cells) ? p.cells : [];
        if (rowIdxs.length) parts.push(rowIdxs.length + ' row' + (rowIdxs.length === 1 ? '' : 's'));
        if (colIdxs.length) parts.push(colIdxs.length + ' column' + (colIdxs.length === 1 ? '' : 's'));
        if (cells.length) parts.push(cells.length + ' cell' + (cells.length === 1 ? '' : 's'));
        return 'Remove the highlight from ' + (parts.join(', ') || 'the selection') + '.';
      }
    },

    // Drives the same per-person view filter as the manual Filter Rows
    // button/popover (daFilterState) -- it only hides rows in the grid,
    // nothing is deleted, and it isn't part of undo/redo, same as when a
    // person builds the filter by hand. Takes the WHOLE rule set in one
    // call (replacing whatever filter, if any, was already active) rather
    // than one rule per call, matching the same one-shot preference as
    // dg_configure_chart -- "show pending orders over 10000" is naturally
    // two conditions at once. context.activeFilter (see getKadessaContext's
    // dataarrange branch) shows Kadessa what's currently applied so she can
    // build on it ("also hide the empty rows") instead of guessing.
    //   operator: one of contains/notcontains/equals/notequals/starts/ends/
    //     gt/gte/lt/lte/between/oneof/empty/notempty (DA_FILTER_OPS keys).
    //   colIdx: 0-based column index, or '*' for "any column".
    //   value: required for every operator except empty/notempty.
    //   value2: required only for 'between' (the upper bound; order doesn't
    //     matter, the filter sorts the two itself). 'oneof' takes a single
    //     comma-separated value string, e.g. "Pending, Overdue".
    //   gt/gte/lt/lte/equals/between compare numerically when both sides
    //     parse as numbers (currency symbols, commas and Cr/Lakh/K/Mn/Bn
    //     suffixes are stripped first, same as the rest of Data
    //     Arrangement), then as dates (DD/MM/YYYY, YYYY-MM-DD, "12 Jan
    //     2024"), then as plain text -- so "amount > 50000" and "date after
    //     01/04/2024" both work without Kadessa needing to know the column's
    //     type in advance.
    da_set_filter: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        const rulesIn = Array.isArray(p.rules) ? p.rules : [];
        if (!rulesIn.length) throw new Error('no filter conditions given');
        const validOps = DA_FILTER_OPS.map(function(o){ return o[0]; });
        const rules = rulesIn.map(function(rr){
          const op = String(rr.operator || '').toLowerCase();
          if (validOps.indexOf(op) === -1) throw new Error('"' + rr.operator + '" is not a filter condition I understand');
          let col = rr.colIdx;
          if (col === '*' || col === undefined || col === null) col = '*';
          else {
            col = Number(col);
            if (!(col >= 0 && col < ds.headers.length)) throw new Error('column ' + (rr.colIdx) + ' is outside the table');
          }
          const needsVal = !DA_FILTER_OPS_NOVAL[op];
          if (needsVal && (rr.value === undefined || String(rr.value) === '')) throw new Error('the "' + op + '" condition needs a value');
          if (op === 'between' && (rr.value2 === undefined || String(rr.value2) === '')) throw new Error('"is between" needs both a from and a to value');
          return { col: col, op: op, val: needsVal ? String(rr.value) : '', val2: op === 'between' ? String(rr.value2) : undefined };
        });
        const st = daFilterGetState(ds);
        st.rules = rules;
        st.match = (p.match === 'any') ? 'any' : 'all';
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const rules = Array.isArray(p.rules) ? p.rules : [];
        const n = rules.length;
        return 'Filter rows by ' + n + ' condition' + (n === 1 ? '' : 's') + (n > 1 ? ' (match ' + (p.match === 'any' ? 'any' : 'all') + ')' : '') + '.';
      }
    },
    da_clear_filter: {
      risk: 'safe',
      run: function(){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daFilterGetState(ds).rules = [];
        daPersist();
        daRenderTable();
      },
      label: function(){ return 'Clear the row filter.'; }
    },

    // Excel-style "Data Validation" pick-lists, driven by Kadessa. Mirrors
    // daSaveDropdownModal's own save logic exactly (dedupe, column-wide
    // list clears older single-cell overrides in that column) so a
    // Kadessa-set dropdown behaves identically to one set through the modal.
    // NOTE: these two entries were missing entirely until now -- the Worker
    // has offered this tool to Kadessa since v28, but with nothing here to
    // run it, every attempt surfaced as "I don't recognize that action yet".
    da_set_dropdown: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureDropdownStore(ds);
        const ci = p.colIdx;
        if (ci == null || ci < 0 || ci >= (ds.headers || []).length) throw new Error('column ' + ci + ' does not exist in this table');
        const options = Array.isArray(p.options)
          ? [...new Set(p.options.map(function(s){ return String(s).trim(); }).filter(function(s){ return s !== ''; }))]
          : [];
        if (!options.length) throw new Error('at least one option is needed');
        const colors = daAutoAssignDropdownColors(options);
        if (p.rowIdx !== undefined && p.rowIdx !== null) {
          const ri = p.rowIdx;
          if (ri < 0 || ri >= (ds.rows || []).length) throw new Error('row ' + ri + ' does not exist in this table');
          ds.cellDropdowns[ri + '_' + ci] = options;
          ds.cellDropdownColors[ri + '_' + ci] = colors;
        } else {
          ds.colDropdowns[ci] = options;
          ds.colDropdownColors[ci] = colors;
          // A column-wide list takes over, so any older single-cell
          // overrides in this column would just be confusing leftovers.
          Object.keys(ds.cellDropdowns).forEach(function(k){ if (k.endsWith('_' + ci)) delete ds.cellDropdowns[k]; });
          Object.keys(ds.cellDropdownColors).forEach(function(k){ if (k.endsWith('_' + ci)) delete ds.cellDropdownColors[k]; });
        }
        daPersist();
        daRenderTable();
      },
      label: function(p){
        const where = (p.rowIdx !== undefined && p.rowIdx !== null)
          ? ('cell ' + daColToLetters(p.colIdx) + (p.rowIdx + 1))
          : ('column ' + daColToLetters(p.colIdx));
        const opts = Array.isArray(p.options) ? p.options : [];
        return 'Add a dropdown to ' + where + ' with choices: ' + opts.slice(0, 6).join(', ') + (opts.length > 6 ? ', ...' : '') + '.';
      }
    },
    da_set_text_display: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        if (typeof p.wrap === 'boolean') ds.wrap = p.wrap;
        const nCols = (ds.headers || []).length;
        const cols = p.fitAll ? ds.headers.map(function(_, i){ return i; }) : (Array.isArray(p.fitColumns) ? p.fitColumns.filter(function(i){ return i >= 0 && i < nCols; }) : []);
        if (cols.length) daColAutoFit(cols, null);
        else { daPersist(); daRenderTable(); }
      },
      label: function(p){
        if (p.fitAll) return 'Fit every column to its longest text.';
        if (Array.isArray(p.fitColumns) && p.fitColumns.length) return 'Fit column ' + p.fitColumns.map(daColToLetters).join(', ') + ' to its longest text.';
        return p.wrap === false ? 'Turn Wrap Text off.' : 'Turn on Wrap Text so every cell shows its full text.';
      }
    },
    da_remove_dropdown: {
      risk: 'safe',
      run: function(p){
        daEnsureVisible();
        const ds = daGetActive(); if (!ds) throw new Error('no table is open');
        daEnsureDropdownStore(ds);
        const ci = p.colIdx;
        if (ci == null || ci < 0 || ci >= (ds.headers || []).length) throw new Error('column ' + ci + ' does not exist in this table');
        const ri = (p.rowIdx !== undefined && p.rowIdx !== null) ? p.rowIdx : -1;
        daRemoveDropdown(ri, ci);
      },
      label: function(p){
        return (p.rowIdx !== undefined && p.rowIdx !== null)
          ? 'Remove the dropdown from cell ' + daColToLetters(p.colIdx) + (p.rowIdx + 1) + '.'
          : 'Remove the dropdown from column ' + daColToLetters(p.colIdx) + '.';
      }
    },

    // Custom-columns table creation -- the Data Arrangement counterpart to
    // mf_create_form. Throws client-side (daCreateTableWithColumns) if no
    // usable column names come through, so an empty/garbled columns array
    // surfaces as a normal reply asking what columns are wanted, rather
    // than silently creating a table with no headers.
    da_create_table: {
      risk: 'safe',
      // FIX: dropdowns now flows through, so Kadessa can attach a pick-list to
      // an obviously-fixed-value column (Status, Priority, RSVP...) in the
      // SAME call that creates the table, rather than that column sitting
      // there as a plain text cell until a separate da_set_dropdown call
      // happens to follow. Each entry is { colIdx, options }, where colIdx
      // indexes into the `columns` array in THIS call. Bad entries are
      // skipped by daCreateTableWithColumns rather than failing table
      // creation.
      run: function(p){ daCreateTableWithColumns(p.name, p.columns, p.rows, p.dropdowns); },
      label: function(p){
        const cols = Array.isArray(p.columns) ? p.columns.filter(function(c){ return c && String(c).trim(); }) : [];
        const ddCount = Array.isArray(p.dropdowns) ? p.dropdowns.filter(function(d){ return d && Array.isArray(d.options) && d.options.length; }).length : 0;
        return 'Create a new table' + (p.name ? ' called "' + p.name + '"' : '') + (cols.length ? ' with ' + cols.length + ' column' + (cols.length === 1 ? '' : 's') + ' (' + cols.slice(0, 4).join(', ') + (cols.length > 4 ? ', ...' : '') + ')' : '') + (ddCount ? ', ' + ddCount + ' with dropdown' + (ddCount === 1 ? '' : 's') + ' attached' : '') + '.';
      }
    },
    // Template-based table creation, the counterpart to
    // mf_create_from_template above: reuses DA_TABLE_TEMPLATES so a
    // Kadessa-started "lead management" / "sales tracker" / etc. table always
    // gets the same real columns a person picking a template by hand would
    // see. Guards against an unknown/typo'd key the same way
    // mf_create_from_template guards its own `template` param.
    // da_link_tables {table, keyColumn, parentTable, parentKeyColumn?, pullColumns?: string[]}
    //   -- connects a CHILD table to a PARENT table by a shared key column
    //   (e.g. Deals.Client ID -> Clients.Client ID). Turns Interconnect
    //   tables ON, gives the key column a dropdown of valid parent keys,
    //   flags unknown keys, and adds pullColumns (parent columns, by header
    //   name) as live lookup columns. Create parent tables first.
    da_link_tables: {
      risk: 'safe',
      run: function(p){ daKadessaLinkTables(p); },
      label: function(p){ return 'Connect ' + (p.table || 'a table') + ' to ' + (p.parentTable || 'another table') + ' by ' + (p.keyColumn || 'a shared column'); }
    },
    // da_add_summary {table, keyColumn, childTable, childKeyColumn?, kind: count|sum|average|remaining, valueColumn?, startColumn?, columnName?}
    //   -- adds a column to a PARENT table that counts or adds up the matching rows of a CHILD table, so it updates by itself.
    da_add_summary: {
      risk: 'safe',
      run: function(p){ daKadessaAddSummary(p); },
      label: function(p){ return 'Add a ' + (p.kind || 'summary') + ' column to ' + (p.table || 'a table') + ' from ' + (p.childTable || 'another table'); }
    },
    // da_remember_tables {tables: [{table, note?, connections?: [{column?, toTable, toColumn?, status?, how?}]}]}
    //   -- saves what the PERSON said a table is for, and whether tables are connected or not, so she knows next time.
    //   Notes live on the table itself (ds.note, ds.kconn) and travel with it. Works from any panel; no table switch needed.
    da_remember_tables: {
      risk: 'safe',
      run: function(p){ daKadessaRememberTables(p); },
      label: function(p){
        var n = Array.isArray(p.tables) ? p.tables.length : 0;
        return 'Remember what you told me about ' + n + ' table' + (n === 1 ? '' : 's') + '.';
      }
    },
    // da_rename_tab {tab?, newName} / da_move_tab {tab?, to? | position? | before? | after?}
    //   -- rename or reorder the TABLE TABS along the top of Data Arrangement (js/108 on top of js/107). Not chart tabs in
    //   Diagrams & Graphs, not a table placed on a PDF page, not a column heading. Matching is strict (js/108 resolve):
    //   a wrong or doubtful name stops with a plain error that lists the tabs. Each hands back a line (say) that states what
    //   REALLY happened (final name, new position, formulas updated) so her reply can never claim more than was done.
    da_rename_tab: {
      risk: 'safe',
      run: function(p){ if (!window.daTabsKadessa) throw new Error('renaming tabs is not available in this version of the app'); return window.daTabsKadessa.rename(p); },
      label: function(p){ return 'Rename the tab ' + (p.tab ? '\"' + p.tab + '\"' : 'that is open') + ' to \"' + (p.newName || '') + '\".'; }
    },
    da_move_tab: {
      risk: 'safe',
      run: function(p){ if (!window.daTabsKadessa) throw new Error('moving tabs is not available in this version of the app'); return window.daTabsKadessa.move(p); },
      label: function(p){
        var where = p.position ? p.position : (p.to != null ? 'position ' + p.to : (p.before ? 'before ' + p.before : (p.after ? 'after ' + p.after : 'a new place')));
        return 'Move the tab ' + (p.tab ? '\"' + p.tab + '\"' : 'that is open') + ' to ' + where + '.';
      }
    },
    da_create_table_from_template: {
      risk: 'safe',
      run: function(p){
        if (!p.table || !DA_TABLE_TEMPLATES[p.table]) throw new Error('unknown table template "' + p.table + '"');
        daCreateTableFromTemplate(p.table);
      },
      label: function(p){
        const tpl = DA_TABLE_TEMPLATES[p.table];
        return 'Create a new "' + (tpl ? tpl.name : p.table) + '" table' + (tpl ? ' with ' + tpl.columns.length + ' columns ready to fill in' : '') + '.';
      }
    },

    dg_set_type:       { risk: 'safe',    run: function(p){ return kdgSetType(p.chartType); }, label: function(p){ return 'Change chart type to ' + p.chartType + '.'; } },
    // One-shot version of "set X, set Y, set type" for building a whole new
    // chart from a request like "customer vs CAC" in a single turn, instead
    // of needing three separate actions (and three round-trips) to finish.
    // colIdx params are optional so Kadessa can still adjust just one axis
    // without having to already know the other.
    dg_configure_chart: {
      risk: 'safe',
      run: function(p){
        if (p.xColIdx !== undefined && p.xColIdx !== null && p.xColIdx !== '') dgQuickSetXAxis(String(p.xColIdx));
        if (p.yColIdx !== undefined && p.yColIdx !== null && p.yColIdx !== '') dgQuickSetYAxis(String(p.yColIdx));
        if (p.chartType) { var kr = kdgSetType(p.chartType); if (kr) return kr; }
      },
      label: function(p){
        const parts = [];
        if (p.xColIdx !== undefined && p.xColIdx !== '') parts.push('X-axis to column ' + p.xColIdx);
        if (p.yColIdx !== undefined && p.yColIdx !== '') parts.push('Y-axis to column ' + p.yColIdx);
        if (p.chartType) parts.push('chart type to ' + p.chartType);
        return 'Set ' + (parts.join(', ') || 'up the chart') + '.';
      }
    },
    dg_set_palette:    { risk: 'safe',    run: function(p){ dgSetPaletteScheme(p.scheme); }, label: function(p){ return 'Switch color palette to ' + p.scheme + '.'; } },
    dg_add_row:        { risk: 'safe',    run: function(){ dgAddRow(); }, label: function(){ return 'Add a new data row to the chart.'; } },
    dg_set_x_axis:     { risk: 'safe',    run: function(p){ dgQuickSetXAxis(String(p.colIdx)); }, label: function(p){ return 'Set the X-axis column.'; } },
    dg_set_y_axis:     { risk: 'safe',    run: function(p){ dgQuickSetYAxis(String(p.colIdx)); }, label: function(p){ return 'Set the Y-axis column.'; } },
    // ── Kadessa v57: Diagrams & Graphs hands ───────────────────────────
    dg_build_chart:    { risk: 'safe', run: function(p){ return kdgBuildChart(p); }, label: function(p){ return 'Build a ' + kdgTypeLabel(p.chart_type) + ' chart.'; } },
    dg_style_chart:    { risk: 'safe', run: function(p){ return kdgStyleChart(p); }, label: function(){ return 'Restyle the chart.'; } },
    dg_edit_rows:      { risk: 'safe', run: function(p){ return kdgEditRows(p); }, label: function(){ return 'Edit the chart data.'; } },
    dg_add_text:       { risk: 'safe', run: function(p){ return kdgAddText(p); }, label: function(p){ return 'Add a note to the chart.'; } },
    dg_load_template:  { risk: 'safe', run: function(p){ kdgEnsureSection(); kdgEnsureMode('chart'); if (!DG_TEMPLATES[p.template]) throw new Error('unknown sample chart'); dgApplyTemplate(p.template); }, label: function(p){ return 'Load a sample chart.'; } },
    dg_set_mode:       { risk: 'safe', run: function(p){ kdgEnsureSection(); dgSetDgMode(p.mode); }, label: function(p){ return 'Switch to ' + p.mode + ' mode.'; } },
    dg_build_diagram:  { risk: 'safe', run: function(p){ return kdgBuildDiagram(p); }, label: function(){ return 'Draw the diagram.'; } },
    dg_flow_template:  { risk: 'safe', run: function(p){ kdgEnsureSection(); dgSetDgMode('flow'); dgFlowInsertTemplate(p.template); }, label: function(){ return 'Load a diagram starter.'; } },
    dg_build_map:      { risk: 'safe', run: function(p){ return kdgBuildMap(p); }, label: function(){ return 'Build the map.'; } },
    dg_chart_from_table: { risk: 'safe', run: function(p){ return kdgChartFromTable(p); }, label: function(p){ return 'Chart ' + (p.y_columns || []).join(', ') + ' by ' + p.x_column + '.'; } },
    da_analyze:        { risk: 'safe', run: function(p){ return kdaAnalyze(p); }, label: function(){ return 'Analyse the table.'; } },
    dg_export:         { risk: 'safe', run: function(p){ kdgEnsureSection(); dgExportChart(p.format === 'jpeg' ? 'jpeg' : 'png'); }, label: function(p){ return 'Download the chart as ' + String(p.format || 'png').toUpperCase() + '.'; } },
    // Push chart tabs to the Workspace: one, some or all, with Kadessa choosing new pages or one shared page.
    dg_push_tabs:      { risk: 'safe', run: function(p){ return kdgPushTabs(p); }, label: function(p){
      p = p || {};
      if (p.which === 'all') return 'Push every chart tab to the Workspace.';
      if (Array.isArray(p.tabs) && p.tabs.length) return 'Push ' + p.tabs.slice(0, 4).join(', ') + ' to the Workspace.';
      return 'Push the open chart to the Workspace.';
    } },
    // The Worker has always offered this tool name. It now does the same job as dg_push_tabs for the open chart.
    pipeline_diagram_to_pdf: { risk: 'safe', run: function(p){ return kdgPushTabs({ which: 'open', placement: (p && p.mode === 'live') ? 'one_page' : 'new_pages' }); }, label: function(){ return 'Push the open chart to the Workspace.'; } },

    // The Worker has always offered these four pipeline tools, but this table had no entry for them,
    // so every call ended in "I don't recognize that action yet" even though the card said DONE.
    // Each one reuses the same function as the matching button, nothing new is built here.
    // Table -> Diagrams & Graphs: same as the Push to Diagrams button (smart push, own tab, only filtered rows).
    pipeline_da_to_diagram: { risk: 'safe', run: function(){
      daEnsureVisible();
      var ds = daGetActive();
      if (!ds) throw new Error('no table is open');
      if (typeof daPushToDiagrams !== 'function') throw new Error('Diagrams & Graphs is not ready yet');
      daPushToDiagrams(null);
      return null;
    }, label: function(){ return 'Send the open table to Diagrams & Graphs.'; } },
    // Table -> PDF Editor: same as the Push to Workflow button. filtered_only sends just the rows the row filter shows.
    pipeline_da_to_pdf: { risk: 'safe', run: async function(p){
      p = p || {};
      daEnsureVisible();
      if (!daGetActive()) throw new Error('no table is open');
      await daPushToWorkflow(p.mode === 'live' ? 'live' : 'new', { filteredOnly: !!p.filtered_only });
      return null;
    }, label: function(p){ return (p && p.filtered_only ? 'Send the filtered rows' : 'Send the table') + ' to the PDF Editor.'; } },
    // Written Word/PDF report -> real headings and body text on new pages (helper lives in js/06).
    pipeline_report_to_pdf: { risk: 'safe', run: function(p){ return kadessaInsertReportFromProse(p || {}); }, label: function(){ return 'Put the written report on new PDF pages.'; } },
    // Filtered rows as a table first, then the three summaries (helper lives in js/06).
    pipeline_filtered_report_to_pdf: { risk: 'safe', run: function(p){ return kadessaFilteredReportToPdf(p || {}); }, label: function(){ return 'Build the report from the filtered rows.'; } },
    // pipeline_form_to_pdf still has no handler: nothing in the app pushes a form to the PDF Editor yet.

    // Previously there was NO way for Kadessa to start a brand-new form at
    // all -- mf_add_field/_update_title/etc. all silently no-op via
    // mfGetCurrentForm() returning undefined when mfState.currentId is
    // unset (no form open yet, e.g. a fresh "My Forms" gallery with 0
    // forms). That's why "create a registration form" would say "On it"
    // and then visibly do nothing: there was no active form for any of
    // the real mf_* actions to act on. This creates the blank form first
    // (mirroring the "New Form" button), then optionally sets its title/
    // description and adds every requested field with its real label and
    // required flag, all in the same action so the whole form appears in
    // one go instead of needing an add_field round trip per field.
    mf_create_form: {
      risk: 'safe',
      run: function(p){
        mfCreateFromTemplate('blank');
        const f = mfGetCurrentForm();
        if (!f) throw new Error('form did not open after creation');
        if (p.title) { f.title = p.title; }
        if (p.description) { f.desc = p.description; }
        if (Array.isArray(p.fields)){
          p.fields.forEach(function(spec){
            if (!spec || !spec.type) return;
            const field = mfNewField(spec.type);
            if (spec.label) field.label = spec.label;
            if (spec.required) field.required = true;
            // v70: real choices for multiple choice and dropdown questions (the placeholders from mfNewField stay only if none arrive).
            if (spec.type === 'mcq' || spec.type === 'select'){
              const op = kmfCleanOptions(spec.options);
              if (op) field.options = op;
            }
            if (spec.type === 'rating' && spec.stars) field.max = Math.min(10, Math.max(3, parseInt(spec.stars, 10) || 5));
            f.fields.push(field);
          });
        }
        mfTouch(f);
        mfRenderFieldList();
        mfRenderPreview();
        const brandP = kmfBrandKitLogo(f);
        if (brandP) return brandP.then(function(){ if (p.look) return kmfApplyLook(f, p.look); });
        if (p.look) return kmfApplyLook(f, p.look); // v67: style + template chosen from the business, same call
      },
      label: function(p){
        const n = Array.isArray(p.fields) ? p.fields.length : 0;
        return 'Create a new form' + (p.title ? ' called "' + p.title + '"' : '') + (n ? ' with ' + n + ' field' + (n === 1 ? '' : 's') : '') + '.';
      }
    },
    // Template-based creation, the counterpart to mf_create_form above:
    // reuses the exact same gallery function the "Browse Templates" cards
    // call (mfCreateFromTemplate), so a Kadessa-started template form is
    // identical to one a user picked by hand -- same fields, same
    // accent color, same opened editor. Guards against an unknown/typo'd
    // key rather than silently doing nothing, since MF_TEMPLATES is keyed
    // by camelCase ids the model has to get exactly right.
    mf_create_from_template: {
      risk: 'safe',
      run: function(p){
        // v68: read the form-content templates from MF_FORM_TEMPLATES. window.MF_TEMPLATES gets overwritten by js/74
        // (the Flow looks, an array), which made every template look "unknown" here.
        const FT = window.MF_FORM_TEMPLATES || {};
        if (!p.template || !FT[p.template]){
          // No such ready-made form: start a blank one instead of failing, so she can keep going with mf_add_field.
          mfCreateFromTemplate('blank');
          const nf = mfGetCurrentForm();
          if (nf && p.look) return kmfApplyLook(nf, p.look);
          return { say: 'I did not have a ready-made form for that, so I started a blank one.' };
        }
        mfCreateFromTemplate(p.template);
        const tf = mfGetCurrentForm();
        const brandT = kmfBrandKitLogo(tf);
        if (brandT) return brandT.then(function(){ if (p.look) return kmfApplyLook(mfGetCurrentForm(), p.look); });
        if (p.look) return kmfApplyLook(mfGetCurrentForm(), p.look); // v67
      },
      label: function(p){
        const tpl = (window.MF_FORM_TEMPLATES || {})[p.template];
        return 'Start a new form from the "' + (tpl ? tpl.name : p.template) + '" template.';
      }
    },
    // v67: Kadessa chooses the look of the open form (Flow or Standard, one of the 24 templates, animation, logo colours,
    // accent). The same code runs when she passes a `look` on mf_create_form / mf_create_from_template.
    mf_set_look: {
      risk: 'safe',
      run: function(p){ return kmfApplyLook(mfGetCurrentForm(), p); },
      label: function(p){
        const bits = [];
        if (p.style) bits.push(p.style + ' style');
        if (p.template && p.template !== 'auto' && p.template !== 'none') bits.push('the ' + p.template + ' template');
        else if (p.template === 'auto' || p.business) bits.push('a template that suits the business');
        if (p.animation === false) bits.push('no animation');
        return 'Set the form look' + (bits.length ? ': ' + bits.join(', ') : '') + '.';
      }
    },
    // Publishing hits the real Supabase-backed publish flow (same code
    // path as the Publish button), so it needs an actual signed-in user
    // and a saved form -- mfPublishForm() already handles both cases
    // (not logged in / no form open) with its own toast, which surfaces
    // to the user as a normal Kadessa reply if run() throws.
    mf_publish_form: {
      risk: 'confirm',
      run: function(){ return mfPublishForm(); },
      label: function(){ return 'Publish this form and generate a shareable link.'; }
    },
    // v70: label, required and real choices are applied, so an added MCQ or dropdown does not open with Option 1, Option 2.
    mf_add_field: {
      risk: 'safe',
      run: function(p){
        const f = mfGetCurrentForm();
        if (!f) throw new Error('no form is open');
        const field = mfNewField(p.type);
        if (p.label) field.label = String(p.label);
        if (p.required) field.required = true;
        if (p.type === 'mcq' || p.type === 'select'){
          const op = kmfCleanOptions(p.options);
          if (op) field.options = op;
        }
        f.fields.push(field);
        mfTouch(f);
        mfRenderFieldList();
        mfRenderPreview();
        if (typeof mfRevealNewField === 'function') mfRevealNewField(f);
      },
      label: function(p){ return 'Add a ' + (p.label ? '"' + p.label + '" ' : '') + p.type + ' field to the form.'; }
    },
    mf_update_title:   { risk: 'safe',    run: function(p){ mfUpdateTitle(p.title); }, label: function(p){ return 'Rename the form to "' + p.title + '".'; } },
    mf_update_description: { risk: 'safe', run: function(p){ mfUpdateDesc(p.description); }, label: function(p){ return 'Update the form description.'; } },
    // Sets one social/contact link shown as an icon row on the published
    // form. Guards against an unknown platform key the same way
    // mf_create_from_template guards against an unknown template, since a
    // typo'd key would otherwise silently do nothing (mfSetSocialLink has
    // no validation of its own). Passing an empty value clears that link.
    mf_set_social_link: {
      risk: 'safe',
      run: function(p){
        const validPlatforms = ['instagram', 'linkedin', 'whatsapp', 'x', 'youtube', 'website'];
        if (!p.platform || validPlatforms.indexOf(p.platform) === -1) throw new Error('unknown social platform "' + p.platform + '"');
        mfSetSocialLink(p.platform, p.value || '');
        mfRenderSocialLinks();
      },
      label: function(p){
        return (p.value ? 'Set' : 'Clear') + ' the form\'s ' + p.platform + ' link' + (p.value ? ' to "' + p.value + '"' : '') + '.';
      }
    },
    // Applies an image the person attached this turn as the form's logo
    // (centered watermark + auto-matched accent color) -- mirrors the
    // PDF Editor's pdfedSetRefineLogoFromFile flow, reading from
    // kadessaPendingAttachments (in scope here, see KADESSA ASSISTANT MODULE)
    // rather than asking the model to echo back raw image data as a param.
    mf_set_logo: {
      risk: 'safe',
      run: async function(){
        const entry = kadessaPendingAttachments.find(function(a){ return a.kind === 'logo'; });
        if (!entry) throw new Error('no image attached this turn to use as a logo');
        await mfSetLogoFromDataUrl(entry.dataUrl);
      },
      label: function(){ return 'Set the attached image as this form\'s logo.'; }
    },
    // Same attachment as above, applied as the faint full-width header
    // banner instead of the centered logo watermark -- Kadessa picks whichever
    // of mf_set_logo / mf_set_banner matches how the person described the
    // image (see SYSTEM_PROMPT).
    mf_set_banner: {
      risk: 'safe',
      run: async function(){
        const entry = kadessaPendingAttachments.find(function(a){ return a.kind === 'logo'; });
        if (!entry) throw new Error('no image attached this turn to use as a banner');
        await mfSetBannerFromDataUrl(entry.dataUrl);
      },
      label: function(){ return 'Set the attached image as this form\'s header banner.'; }
    },
    // mf_edit_fields {edits:[{id? | q?, label?, options?, required?, type?, stars?}]} -- change questions that ALREADY exist (js/110).
    //   Several questions in one call = one undo step. Everything is checked first; a bad edit changes nothing. The line she gets
    //   back says what REALLY changed, so her reply cannot claim more than was done.
    mf_edit_fields: {
      risk: 'safe',
      run: function(p){ if (!window.mfEditKadessa) throw new Error('changing questions is not available in this version of the app'); return window.mfEditKadessa.apply(p); },
      label: function(p){
        var n = Array.isArray(p.edits) ? p.edits.length : 0;
        return 'Change ' + n + ' question' + (n === 1 ? '' : 's') + ' in the form.';
      }
    },
    mf_toggle_required: { risk: 'safe',   run: function(p){ mfToggleFieldRequired(p.fieldId, !!p.required); }, label: function(p){ return (p.required ? 'Mark' : 'Unmark') + ' that field as required.'; } },
    mf_remove_field:   { risk: 'confirm', run: function(p){ mfRemoveField(p.fieldId); }, label: function(){ return 'Remove that field from the form. This can be undone with Ctrl+Z.'; } },
    // Pulls in whatever new submissions have landed on the published form's
    // Supabase row since the last check. mfSyncPublishedResponses() already
    // does its own precondition handling via toast (no form open / not
    // published), but toasts are silent from Kadessa's point of view -- she'd
    // say "On it" and the user would see nothing happen. Re-checking the
    // same preconditions here and throwing turns that into a real spoken
    // reply via kadessaExecuteAction's catch block instead.
    mf_sync_responses: {
      risk: 'safe',
      run: async function(p){
        // Build 245: p.formId / p.formTitle let her refresh a specific form
        // (not just the open one); mfSyncPublishedResponses already accepts
        // a form via opts.form.
        const f = mfKadessaResolveForm(p);
        if (!f.publishedId) throw new Error('"' + (f.title || 'Untitled Form') + '" was never published, so there\'s nothing online to check yet');
        await mfSyncPublishedResponses({ silent: true, form: f });
      },
      label: function(p){ return 'Check for new online responses' + (p && p.formTitle ? ' to "' + p.formTitle + '".' : ' to this form.'); }
    },
    // Same reasoning as mf_sync_responses above: mfExportResponsesToDA()
    // handles its own empty-state cases via toast, which Kadessa can't see or
    // relay -- these checks turn that into an actual error message back to
    // the user instead of a silent "On it" that did nothing.
    //
    // Build 245: picks WHICH form. Params:
    //   formId?    exact id from context.forms (preferred)
    //   formTitle? loose title match, used only when no id is given
    //   formIds?   array of ids, to send several forms in one go
    // With none of them it falls back to the open form, exactly as before.
    // Published forms are synced first (opt out with syncFirst:false) so the
    // table has the newest online submissions, not a stale local copy.
    mf_export_responses_to_da: {
      risk: 'safe',
      run: async function(p){
        p = p || {};
        const targets = [];
        if (Array.isArray(p.formIds) && p.formIds.length) {
          p.formIds.forEach(function(id){ const f = mfKadessaResolveForm({ formId: id }); if (targets.indexOf(f) === -1) targets.push(f); });
        } else {
          targets.push(mfKadessaResolveForm(p));
        }

        const sent = [], skipped = [];
        for (const f of targets) {
          const name = f.title || 'Untitled Form';
          if (f.publishedId && p.syncFirst !== false) {
            try { await mfSyncPublishedResponses({ silent: true, form: f }); }
            catch (e) { /* offline or Supabase hiccup: fall through to whatever is saved locally */ }
          }
          if (!mfGetResponses(f).length) { skipped.push('"' + name + '" has no saved responses yet'); continue; }
          if (!f.fields.some(function(fl){ return fl.type !== 'heading' && fl.type !== 'signature'; })) { skipped.push('"' + name + '" has no fillable fields'); continue; }
          const n = mfExportResponsesToDA(f, { noNavigate: true, silent: true });
          if (n) sent.push({ name: name, n: n });
        }

        if (!sent.length) throw new Error(skipped.join('; ') || 'nothing to send');

        if (typeof daWorkspaceRefreshVisibility === 'function') daWorkspaceRefreshVisibility();
        if (typeof daRenderTabs === 'function') daRenderTabs();
        if (typeof daRenderTable === 'function') daRenderTable();
        navigate('dataarrange');
        toast(sent.length === 1
          ? sent[0].n + ' response' + (sent[0].n > 1 ? 's' : '') + ' from "' + sent[0].name + '" sent to Data Arrangement'
          : sent.length + ' forms sent to Data Arrangement, one table each', 'success');
        if (skipped.length) toast('Skipped: ' + skipped.join('; '), 'info');
      },
      label: function(p){
        p = p || {};
        return 'Send ' + (p.formTitle ? '"' + p.formTitle + '"' : (Array.isArray(p.formIds) && p.formIds.length > 1 ? 'those forms' : 'this form')) + '\'s saved responses into Data Arrangement as a table.';
      }
    },

    // Kadessa's own "read this page" tool. Tiered exactly like the manual
    // Extract Text button (pdfedExtractPlainTextForPage / pdfedReadPageForKadessa
    // above): a real PDF text layer is used directly whenever one exists --
    // free, exact, no OCR or AI involved at all -- and only falls to local
    // OCR (PP-OCR/Tesseract, still free, still no AI) for flattened/scanned
    // pages or photos. Only when THAT comes back low-confidence does this
    // stash the page image in pdfedKadessaLastLowConfidenceRead, so a follow-up
    // pdfed_vision_reread_page call (below) can re-use it without redoing any
    // work. Results are shown in the same Extract Text modal the manual
    // button uses, so this looks and behaves identically to a person
    // clicking it themselves -- Copy/Download both just work.
    pdfed_read_page: {
      risk: 'safe',
      run: async function(p){
        if (pdfed.active < 0) throw new Error('no PDF is open');
        const idx = (p.pageNumber != null && p.pageNumber !== '') ? (Number(p.pageNumber) - 1) : pdfed.active;
        if (!(idx >= 0 && idx < pdfed.pages.length)) throw new Error('page ' + p.pageNumber + ' does not exist in this document');
        const pg = pdfed.pages[idx];

        pdfedKadessaLastLowConfidenceRead = null;
        pdfedShowOcrProgress('Reading page…');
        try {
          const worker = await pdfedGetOcrWorker();
          const result = await pdfedReadPageForKadessa(pg, worker);
          pdfedShowExtractTextModal([{ page: idx + 1, text: result.text }]);
          if (result.source === 'ocr' && result.dataUrl && result.confidence < PDFED_VISION_FALLBACK_MAX_CONF) {
            pdfedKadessaLastLowConfidenceRead = { pageIdx: idx, dataUrl: result.dataUrl, ocrText: result.text, confidence: result.confidence };
            toast('That looked like a rough scan (OCR confidence ' + result.confidence + '%). Say "get a better read with AI" if the text doesn\'t look right.', 'info');
          }
        } finally {
          pdfedHideOcrProgress();
        }
      },
      label: function(p){ return 'Read page ' + (p.pageNumber || 'the current page') + ' -- real PDF text where it exists, local OCR otherwise, no AI vision unless that local read comes back unclear.'; }
    },
    // Paid fallback -- only meaningful right after pdfed_read_page flagged an
    // uncertain OCR result (pdfedKadessaLastLowConfidenceRead set), or when the
    // person says the text Kadessa just read came out wrong. Sends the ACTUAL
    // page image straight to GPT-5.6 Luna's vision input for an exact
    // transcription pass, via the dedicated callKadessaVisionOcr() request --
    // never the ambient low-res screenshot captureVisionSnapshot attaches to
    // every ordinary turn. risk:'confirm' (unlike nearly every other action
    // here) because this is the one path that costs SARVARC real money per
    // call -- gated behind a free local read having already come back
    // uncertain, exactly the point of building it this way.
    pdfed_vision_reread_page: {
      risk: 'confirm',
      run: async function(){
        const pending = pdfedKadessaLastLowConfidenceRead;
        if (!pending) throw new Error("there's no recent uncertain page read to re-check -- ask me to read a page first");
        pdfedShowOcrProgress('Reading text (AI vision)…');
        try {
          const text = await callKadessaVisionOcr(pending.dataUrl, pending.ocrText);
          pdfedShowExtractTextModal([{ page: pending.pageIdx + 1, text: text }]);
          pdfedKadessaLastLowConfidenceRead = null;
        } finally {
          pdfedHideOcrProgress();
        }
      },
      label: function(){ return "Get an exact AI vision re-read of the page that came back unclear from local OCR (uses GPT-5.6 Luna vision -- costs more than the free local read)."; }
    },
    // Actually makes a page live-editable on the canvas, in place -- the gap
    // pdfed_read_page/pdfed_vision_reread_page above deliberately don't
    // close, since those are read-only (they hand text back in a modal).
    // This drives the SAME pipeline the manual "Edit Text" button uses
    // (pdfedStartTextEdit -> pdfedOcrExtract), so a real PDF text layer is
    // used exactly as-is (no OCR, no AI, nothing to get wrong), and only a
    // flattened/scanned page or a photo falls through to OCR at all.
    // risk:'confirm' because for THAT case, if the local OCR read comes back
    // uncertain, this automatically cross-checks the unclear wording against
    // GPT-5.6 Luna vision before finalizing the text (see pdfedOcrExtract's
    // own comment for exactly how that correction is scoped so it can only
    // ever fix wording, never move or restyle anything) -- a real, paid API
    // call, so the person confirms once up front rather than being asked
    // mid-flow. If the page is already editable (saved textBlocks from an
    // earlier session), this just reopens them -- no OCR or vision at all.
    pdfed_make_editable: {
      risk: 'confirm',
      run: async function(p){
        p = p || {};
        if (pdfed.active < 0) throw new Error('no PDF is open');
        const idx = (p.pageNumber != null && p.pageNumber !== '') ? (Number(p.pageNumber) - 1) : pdfed.active;
        if (!(idx >= 0 && idx < pdfed.pages.length)) throw new Error('page ' + p.pageNumber + ' does not exist in this document');
        if (pdfed.active !== idx) await pdfedGoto(idx);
        if (teState.active && pdfed.active === idx) {
          return { pageNumber: idx + 1, note: 'page was already open in Edit Text' };
        }
        await pdfedStartTextEdit({ allowVision: true, visionFetcher: callKadessaVisionOcr });
        return { pageNumber: idx + 1 };
      },
      label: function(p){
        return 'Make page ' + ((p && p.pageNumber) || 'the current page') + ' live-editable right on the canvas -- real PDF text is used exactly as-is, a flattened/scanned page or photo gets read with local OCR and turned into positioned, styled editable boxes in place, and if that local read comes back unclear anywhere, it\'s automatically cross-checked against GPT-5.6 Luna vision before finalizing the text (only for the unclear parts, and only then -- costs more only in that case).';
      }
    },

    pdfed_toggle_crop: { risk: 'safe',    run: function(){ pdfedToggleCrop(); }, label: function(){ return 'Toggle crop mode on the current page.'; } },
    pdfed_insert_table:{ risk: 'safe',    run: function(p){ pdfedInsertTable(p.rows || 3, p.cols || 3, {}); }, label: function(p){ return 'Insert a ' + (p.rows||3) + 'x' + (p.cols||3) + ' table into the page.'; } },
    // Drives the "Style Specific Text" panel directly -- finds every
    // occurrence of p.query across the WHOLE document (all pages, including
    // ones never opened in Edit Text, plus typed-in text boxes) and applies
    // bold/italic/font/colour to each one in a single pass, exactly like a
    // person typing the query and hitting Apply themselves. See
    // pdfedKadessaStyleSpecificText's own comment for the param defaults
    // (bold/italic default false, font/color default "unchanged" -- must
    // be explicit, never inherited from whatever the panel last held) and
    // clear_color for explicitly removing an existing colour. 'safe' since
    // every change lands on the existing teFaf undo stack (Ctrl+Z).
    pdfed_style_specific_text: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaStyleSpecificText(p || {}); },
      label: function(p){
        p = p || {};
        const bits = [];
        if (p.bold) bits.push('bold');
        if (p.italic) bits.push('italic');
        if (p.font) bits.push('a new font');
        if (p.clear_color) bits.push('no colour');
        else if (p.color) bits.push(p.color + ' colour');
        const styleNote = bits.length ? bits.join(', ') : 'the chosen style';
        return 'Find "' + p.query + '" everywhere in the document and apply ' + styleNote + '.';
      }
    },
    // Hands-on resize/opacity control over placed images and text boxes --
    // see pdfedKadessaResizeImage/pdfedKadessaResizeText/pdfedKadessaSetOpacity above
    // for the full param resolution (id / query / "first"/"last"/position,
    // scale_pct vs explicit px, aspect lock, etc).
    pdfed_resize_image: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaResizeImage(p || {}); },
      label: function(p){
        p = p || {};
        const which = p.id ? 'that image' : (p.which ? 'image ' + p.which : 'the image');
        const how = (p.scale_pct !== undefined && p.scale_pct !== null && p.scale_pct !== '')
          ? 'to ' + p.scale_pct + '% of its current size'
          : (p.width_px && p.height_px ? 'to ' + p.width_px + '×' + p.height_px + 'px' : (p.width_px ? 'to a width of ' + p.width_px + 'px' : 'to a height of ' + p.height_px + 'px'));
        return 'Resize ' + which + ' ' + how + '.';
      }
    },
    pdfed_resize_text: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaResizeText(p || {}); },
      label: function(p){
        p = p || {};
        const which = p.query ? '"' + p.query + '"' : (p.id ? 'that text box' : (p.which ? 'text box ' + p.which : 'the text box'));
        const how = (p.scale_pct !== undefined && p.scale_pct !== null && p.scale_pct !== '')
          ? 'to ' + p.scale_pct + '% of its current size'
          : 'to ' + p.font_size_px + 'px';
        return 'Resize ' + which + ' ' + how + '.';
      }
    },
    pdfed_resize_table: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaResizeTable(p || {}); },
      label: function(p){
        p = p || {};
        const which = p.id ? 'that table' : (p.which ? 'table ' + p.which : 'the table');
        const how = (p.scale_pct !== undefined && p.scale_pct !== null && p.scale_pct !== '')
          ? 'to ' + p.scale_pct + '% of its current size'
          : (p.width_px ? 'to a width of ' + p.width_px + 'px' : 'to a height of ' + p.height_px + 'px');
        return 'Resize ' + which + ' ' + how + '.';
      }
    },
    pdfed_set_opacity: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaSetOpacity(p || {}); },
      label: function(p){
        p = p || {};
        const kind = p.kind || 'image';
        const which = p.query ? '"' + p.query + '"' : (p.id ? 'that ' + kind : (p.which ? kind + ' ' + p.which : 'the ' + kind));
        return 'Set ' + which + ' opacity to ' + p.opacity + '%.';
      }
    },
    // Build 278: move things, layer them, and untangle overlapping text. See the block of
    // pdfedKadessaMoveItem / pdfedKadessaArrangeLayer / pdfedKadessaResolveOverlaps above. These hand
    // back { say } when the app made a choice the reply could not know in advance (an
    // auto-picked opacity, a nudge that was kept on the page); kadessaExecuteAction posts it.
    pdfed_move_item: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaMoveItem(p || {}); },
      label: function(p){
        p = p || {};
        const what = p.id ? 'that item' : (p.query ? '"' + p.query + '"' : 'the ' + (p.kind || 'item'));
        const where = p.position ? ' to the ' + String(p.position).replace(/_/g, ' ')
          : ((p.relative_to_id || p.relative_to_query) ? ' next to another item' : ' to a new spot');
        return 'Move ' + what + where + '.';
      }
    },
    pdfed_arrange_layer: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaArrangeLayer(p || {}); },
      label: function(p){
        p = p || {};
        const what = p.id ? 'that item' : (p.query ? '"' + p.query + '"' : 'the ' + (p.kind || 'item'));
        const how = String(p.mode || '').replace(/_/g, ' ');
        return 'Put ' + what + ' ' + (how || 'in a new layer') + '.';
      }
    },
    pdfed_resolve_overlaps: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaResolveOverlaps(p || {}); },
      label: function(){ return 'Pull overlapping text apart on this page.'; }
    },
    // Inserts a brand-new blank page anywhere in the document -- between
    // two existing pages (after_idx), at the end (position:'end'), or right
    // after whichever page is open (both omitted) -- at a real page size.
    // See pdfedKadessaInsertPage above for the full param resolution.
    pdfed_insert_page: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaInsertPage(p || {}); },
      label: function(p){
        p = p || {};
        const posLabel = p.position === 'end' ? 'at the end of the document'
          : (p.after_idx !== undefined && p.after_idx !== null && p.after_idx !== '') ? ('between page ' + (parseInt(p.after_idx,10)+1) + ' and the next')
          : 'right after the current page';
        const fmt = String(p.format || 'a4').toLowerCase() === 'custom'
          ? ((p.width_mm||210) + '×' + (p.height_mm||297) + 'mm')
          : String(p.format || 'a4').toUpperCase();
        const withText = Array.isArray(p.content) && p.content.length ? ', with editable text on it' : '';
        return 'Insert a new ' + fmt + ' page ' + posLabel + withText + '.';
      }
    },
    // Build 242: puts EDITABLE text boxes on a page that already exists (for
    // example one the person designed). Kadessa reads the screenshot, picks the
    // open area, and passes it as a region in percent of the page. See
    // pdfedKadessaAddTextToPage above.
    pdfed_add_text_to_page: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaAddTextToPage(p || {}); },
      label: function(p){
        p = p || {};
        const n = Array.isArray(p.blocks) ? p.blocks.length : 0;
        return 'Place ' + (n ? n + ' block' + (n === 1 ? '' : 's') + ' of ' : '') + 'editable text on this page.';
      }
    },
    // Content-aware table builder -- the editor-canvas counterpart to
    // da_create_table, but sized from the real text instead of a fixed
    // grid (see pdfedKadessaComputeTableLayout). Use this whenever the
    // person wants an actual table INSIDE a document/page they're
    // designing (an invoice, a comparison, a spec sheet) -- not for Data
    // Arrangement, which is the spreadsheet-style tool and has its own
    // da_create_table action.
    pdfed_create_table: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaCreateTable(p || {}); },
      label: function(p){
        p = p || {};
        const cols = Array.isArray(p.headers) ? p.headers.length : 0;
        const rows = (Array.isArray(p.rows) ? p.rows.length : 0) + 1; // +1 for the header row
        return 'Create a ' + rows + ' x ' + cols + ' table on this page, sized to fit its content.';
      }
    },
    // Workstyle, step 1: learn the look of a finished piece of work and keep it
    // under a name (see js/59-workstyle.js). Measuring is done by plain code,
    // so nothing here depends on the model guessing fonts or sizes. The model
    // only picks the name and whether it means one page or the whole document.
    // Worker tools: workstyle_save {name: string, scope?: 'all'|'current'}
    //               workstyle_list {}
    workstyle_save: {
      risk: 'safe',
      run: async function(p){ return await wstyleSaveFromEditor(p && p.name, { scope: p && p.scope }); },
      label: function(p){
        p = p || {};
        return 'Save the look of this ' + (p.scope === 'current' ? 'page' : 'document') + ' as the work style "' + (p.name || 'My style') + '".';
      }
    },
    workstyle_list: {
      risk: 'safe',
      run: async function(){ return { say: wstyleListSay() }; },
      label: function(){ return 'List your saved work styles.'; }
    },
    // Workstyle, steps 2 and 3: build in a saved style while the person watches
    // (split screen with her cursor, see js/62-workstyle-build.js). Without
    // `content` it is an identical copy, with `content` it is new words in the
    // same look. Worker tool: workstyle_build {name, content?: [{role, text | headers+rows}]}
    workstyle_build: {
      risk: 'safe',
      run: async function(p){ return await wstyleBuild(p && p.name, { fill: p && p.content }); },
      label: function(p){
        p = p || {};
        return (Array.isArray(p.content) && p.content.length ? 'Build new content in the work style \"' : 'Build an identical copy of the work style \"') + (p.name || '') + '\", side by side.';
      }
    },
    // Lets a plain chat instruction ("undo that", "bring it back") reverse
    // whichever action Kadessa herself performed most recently, without the
    // person needing to reach for Ctrl+Z. See kadessaUndoLastAction above for
    // why this only fires when nothing has happened on top of it.
    // Changes the canvas size of one / some / all pages and rearranges the content
    // to suit the new shape (see pdfedKadessaResizeCanvas). Undo puts every page back.
    pdfed_resize_canvas: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaResizeCanvas(p || {}); },
      label: function(p){
        p = p || {};
        let to;
        if (p.aspect_ratio) to = String(p.aspect_ratio);
        else if (p.format && String(p.format).toLowerCase() !== 'custom') to = String(p.format).toUpperCase() + (p.orientation ? ' ' + p.orientation : '');
        else if (p.width_mm && p.height_mm) to = p.width_mm + '\u00d7' + p.height_mm + 'mm';
        else if (p.width_px && p.height_px) to = p.width_px + '\u00d7' + p.height_px + 'px';
        else to = 'a new layout';
        const where = p.pages === 'all' ? 'every page' : (Array.isArray(p.pages) && p.pages.length ? 'page' + (p.pages.length === 1 ? ' ' + p.pages[0] : 's ' + p.pages.join(', ')) : 'this page');
        return 'Change ' + where + ' to ' + to + ' and rearrange the content to fit.';
      }
    },
    kadessa_undo_last_action: {
      risk: 'safe',
      run: function(){
        const r = kadessaUndoLastAction();
        if (!r.undone) {
          throw new Error(r.reason === 'nothing yet'
            ? "there's nothing I've done yet to undo"
            : "something's changed since then, so I can't safely undo just that one thing -- Ctrl+Z (or Cmd+Z) will still step back through it");
        }
        return r;
      },
      label: function(){ return 'Undo my last change.'; }
    },
    // Bakes a solid colour or 2-colour gradient onto one page, every page,
    // or a specific set of pages -- via the same engine as the Design
    // panel's Solid/Gradient controls (see pdfedKadessaSetCanvasFill above).
    // `pages`: 'all' | [1,3,5] (1-based) | omitted for the page currently
    // open. `page_overrides`: [{page, color1, color2, mode?, angle?,
    // opacity?}] lets specific pages get their own different colour/
    // gradient in the SAME call, on top of (or instead of) the base style.
    pdfed_set_canvas_gradient: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaSetCanvasFill(p || {}); },
      label: function(p){
        p = p || {};
        const base = (p.mode === 'solid')
          ? 'Fill with ' + (p.color1 || 'the chosen colour')
          : 'Apply a ' + (p.color1 || 'colour') + ' \u2192 ' + (p.color2 || 'colour') + ' gradient';
        const nOv = Array.isArray(p.page_overrides) ? p.page_overrides.length : 0;
        const ovTxt = nOv ? ', with ' + nOv + ' page' + (nOv === 1 ? '' : 's') + ' getting its own colour' : '';
        if (p.pages === 'all') return base + ' to every page' + ovTxt + '.';
        if (Array.isArray(p.pages) && p.pages.length) return base + ' to page' + (p.pages.length === 1 ? ' ' + p.pages[0] : 's ' + p.pages.join(', ')) + ovTxt + '.';
        return base + ' to this page\'s canvas' + ovTxt + '.';
      }
    },
    // Kadessa chooses a Canvas Style (Backgrounds / Photo Frames from js/90) by reading the content.
    // The choice is hers (see CANVAS STYLE JUDGMENT in the Worker); js/92-kadessa-canvas-style.js
    // runs it and enforces the gravity, frame and legibility rules.
    pdfed_pick_canvas_style: {
      risk: 'safe',
      run: async function(p){
        if (typeof kadessaPickCanvasStyle !== 'function') throw new Error('canvas styles are not loaded yet, refresh the page and try again');
        return await kadessaPickCanvasStyle(p || {});
      },
      label: function(p){ return (typeof kadessaCanvasStyleLabel === 'function') ? kadessaCanvasStyleLabel(p) : 'Set a canvas style.'; }
    },
    // Translates placed text boxes into another language: one page, every
    // page, or a specific set of pages, all in ONE call -- via the same
    // free MyMemory Translation API the manual Translate/Translate All
    // buttons use (see pdfedKadessaTranslatePages above). `pages`/`page_
    // overrides` work exactly like pdfed_set_canvas_gradient's, but each
    // override carries a `lang` instead of a colour, so "translate
    // everything to Hindi, except page 3 which should be Gujarati" is one
    // call: {lang:'hi', pages:'all', page_overrides:[{page:3, lang:'gu'}]}.
    pdfed_translate_pages: {
      risk: 'confirm',
      run: async function(p){ return await pdfedKadessaTranslatePages(p || {}); },
      label: function(p){
        p = p || {};
        const nOv = Array.isArray(p.page_overrides) ? p.page_overrides.length : 0;
        const ovTxt = nOv ? ', with ' + nOv + ' page' + (nOv === 1 ? '' : 's') + ' in its own language' : '';
        const langTxt = p.lang ? '"' + p.lang + '"' : 'the given language';
        if (p.pages === 'all') return 'Translate every page\'s text into ' + langTxt + ovTxt + '. This can be undone per page with Ctrl+Z.';
        if (Array.isArray(p.pages) && p.pages.length) return 'Translate page' + (p.pages.length === 1 ? ' ' + p.pages[0] : 's ' + p.pages.join(', ')) + ' into ' + langTxt + ovTxt + '. This can be undone per page with Ctrl+Z.';
        return 'Translate this page\'s text into ' + langTxt + ovTxt + '. This can be undone with Ctrl+Z.';
      }
    },
    // Sets a placed-text box's fill to a solid colour or a 2-colour
    // gradient, via the exact same engine as the "A" swatch / gradient
    // popover on the Add Text toolbar (see pdfedKadessaSetTextFill above), so
    // it bakes into export identically to a manual edit. `target` picks
    // WHICH box: omit it for whichever box is currently open, or the only
    // text box on the page when none is open; pass `query` (a snippet of
    // the box's own words, e.g. "Prayag Pathak") to aim at a specific box
    // by content when there's more than one candidate; pass target:'all'
    // for every text box on the page at once. `mode` is 'solid'|'gradient',
    // inferred from whether color2 is given when omitted; pass mode:'clear'
    // to strip an existing colour/gradient back to plain black. LEAVE
    // color1/color2 OUT ENTIRELY for a vague ask ("give the heading some
    // colour", "make the title pop") -- this then reads the actual page
    // background behind that text and picks a legible, deliberate-looking
    // pair itself, the same "read the page, don't just guess" judgment
    // pdfed_apply_image_design uses for a vague image request; it does NOT
    // ask the person to pick colours first. angle follows the same CSS
    // linear-gradient() convention as pdfed_set_canvas_gradient (0=up,
    // 90=left-to-right, clockwise); omit it to keep an existing gradient's
    // angle, or default to 90 for a brand-new one.
    pdfed_set_text_fill: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaSetTextFill(p || {}); },
      label: function(p){
        p = p || {};
        const target = p.query ? ('"' + p.query + '"') : (p.target === 'all' ? 'every text box on this page' : 'this text');
        if (p.mode === 'clear') return 'Remove the colour/gradient from ' + target + ' and reset it to plain black.';
        if (p.mode === 'solid' || (p.color1 && !p.color2)) {
          return 'Colour ' + target + (p.color1 ? ' ' + p.color1 : ' with a colour that fits the page') + '.';
        }
        return 'Apply a' + (p.color1 && p.color2 ? (' ' + p.color1 + ' \u2192 ' + p.color2) : '') + ' gradient to ' + target + (p.color1 && p.color2 ? '' : ', picking colours that fit the page') + '.';
      }
    },
    // Bakes any of the Design panel's Cinematic Fade / Premium 3D Cinematic /
    // Cosmic presets onto placed image(s) directly, via the exact same engine
    // as the panel's own Apply Fade button (see pdfedKadessaApplyImageDesign
    // above) -- undo, export, and thumbnails all treat this identically to a
    // manual apply. This is the tool DESIGN STUDIO JUDGMENT in the system
    // prompt above pairs with: for a vague mood/intent request ("make this
    // a bit faded," "give it some uniqueness") Kadessa picks BOTH preset and
    // strength herself and calls this directly, she does not ask the person
    // to choose from the 21 names first.
    pdfed_apply_image_design: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaApplyImageDesign(p || {}); },
      label: function(p){
        p = p || {};
        const preset = PDFED_DESIGN_PRESETS.find(function(pr){ return pr.id === p.preset; });
        const name = preset ? preset.name : (p.preset || 'that fade');
        const strengthNote = (p.strength !== undefined && p.strength !== null && p.strength !== '') ? ' at ' + p.strength + '% strength' : '';
        const targetNote = p.target === 'all' ? ' to every image on this page' : '';
        return 'Apply the ' + name + ' effect' + strengthNote + targetNote + '.';
      }
    },
    // Build 275: Kadessa's own hands on the Image Reshaper + Shape Studio. Cuts placed
    // or gallery images into a built-in shape, a My Shapes entry, or a shape she
    // BUILDS in the same call (recipe / nodes / path), with keep-proportions, zoom,
    // auto-focus on the subject, inset/rotate/flip, bevel, flat border and shadow.
    pdfed_reshape_image: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaReshapeImage(p || {}); },
      label: function(p){
        p = p || {};
        if (p.new_shape && typeof p.new_shape === 'object') {
          return 'Design a new shape' + (p.new_shape.name ? ' ("' + String(p.new_shape.name).slice(0, 40) + '")' : '') + ' and cut the image into it' + (p.target === 'all' ? ' (every image)' : '') + '.';
        }
        const sh = pdfedKadessaFindReshapeShape(p.shape || p.shape_id || p.shapeId || p.name || '');
        return 'Reshape the image into a ' + (sh ? sh.name : (p.shape || 'new')) + ' shape' + (p.target === 'all' ? ' (every image)' : '') + '.';
      }
    },
    // Build 291: take the live shape / filter off a live clip (applying one is pdfed_reshape_image / pdfed_apply_image_design).
    pdfed_clear_live_look: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaClearLiveLook(p || {}); },
      label: function(p){
        p = p || {};
        return 'Remove the live ' + (p.what === 'shape' ? 'shape' : (p.what === 'filter' ? 'filter' : 'shape and filter')) + ' from the clip.';
      }
    },
    pdfed_create_custom_shape: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaCreateCustomShape(p || {}); },
      label: function(p){ return 'Design a new shape called "' + String((p && p.name) || 'My Shape').slice(0, 40) + '" and save it to My Shapes.'; }
    },
    pdfed_edit_custom_shape: {
      risk: 'safe',
      run: async function(p){ return await pdfedKadessaEditCustomShape(p || {}); },
      label: function(p){
        p = p || {};
        return (p.as_copy ? 'Save a changed copy of the "' : 'Change the "') + String(p.shape || 'shape').slice(0, 40) + '" shape.';
      }
    },
    pdfed_delete_custom_shape: {
      risk: 'confirm',
      run: async function(p){ return await pdfedKadessaDeleteCustomShape(p || {}); },
      label: function(p){ return 'Delete the "' + String((p && p.shape) || 'shape').slice(0, 40) + '" shape from My Shapes. This cannot be undone.'; }
    },
    // Build 272: page-to-page transitions (see PAGE TRANSITIONS block). Same engine
    // as the picker next to each + insert button.
    pdfed_set_page_transition: {
      risk: 'safe',
      run: function(p){
        p = p || {};
        const n = pdfed.pages.length;
        if (n < 2) return 'There is only one page, so there is no page change to animate yet.';
        const okIds = PDFED_ANIM_TYPES.map(function(t){ return t.id; });
        // One entry per group of page changes. A single request is one entry; `plan`
        // lets Kadessa give different gaps different looks in the same call.
        const entries = Array.isArray(p.plan) && p.plan.length ? p.plan.slice(0, 60) : [p];
        const done = [];
        entries.forEach(function(o){
          o = (o && typeof o === 'object') ? o : {};
          let idxs = [];
          if (o.after_page !== undefined && o.after_page !== null && o.after_page !== '') {
            idxs = [Number(o.after_page) - 1];
          } else if (Array.isArray(o.pages) && o.pages.length) {
            idxs = o.pages.map(function(x){ return Number(x) - 1; });
          } else if (entries.length === 1 || o.pages === 'all') {
            for (let i = 0; i < n - 1; i++) idxs.push(i);
          }
          idxs = idxs.filter(function(x){ return isFinite(x) && x >= 0 && x < n - 1; });
          if (!idxs.length) return;
          if (o.clear === true) { pdfedAnimClear(idxs); done.push('cleared after page(s) ' + idxs.map(function(i){ return i + 1; }).join(', ')); return; }
          const speed = PDFED_ANIM_SPEEDS[o.speed] ? o.speed : 'normal';
          const extra = {};
          const dur = Number(o.duration_ms);
          if (isFinite(dur) && dur >= 150 && dur <= 4000) extra.ms = Math.round(dur);
          let type, name;
          const hasCustom = o.custom && typeof o.custom === 'object' && !Array.isArray(o.custom) && Object.keys(o.custom).length;
          if (hasCustom) {
            type = 'custom'; extra.spec = pdfedFxSpec(o.custom);
            extra.label = (typeof o.label === 'string' && o.label.trim()) ? o.label.trim() : 'Custom';
            name = extra.label + ' (custom)';
          } else if (okIds.indexOf(o.type) !== -1) {
            type = o.type; name = pdfedAnimName(type);
            if (typeof o.label === 'string' && o.label.trim()) extra.label = o.label.trim();
          } else if (typeof o.type === 'string' && o.type.trim()) {
            throw new Error('"' + o.type + '" is not a built-in preset. Build it yourself with the custom object (motion, direction, mask, fade, dip, scale, out_scale, rotate, ease, edge, base) instead of a type.');
          } else { type = 'fade'; name = pdfedAnimName(type); }
          pdfedAnimSet(idxs, type, speed, extra);
          done.push(name + ' (' + (extra.ms ? extra.ms + 'ms' : speed) + ') after page(s) ' + idxs.map(function(i){ return i + 1; }).join(', '));
        });
        if (!done.length) return 'No valid page changes matched.';
        try { toast(pdfedAnimNoticeText(), 'info'); } catch (e) {}
        const shown = done.length > 12 ? done.slice(0, 12).join('; ') + '; and ' + (done.length - 12) + ' more' : done.join('; ');
        return 'Done: ' + shown + '. Reminder for the user: ' + pdfedAnimNoticeText();
      },
      label: function(p){
        p = p || {};
        if (Array.isArray(p.plan) && p.plan.length) return 'Set page transitions, with a different look for ' + p.plan.length + ' page change(s).';
        if (p.clear === true) return 'Remove the page transition' + (Array.isArray(p.pages) ? ' after page(s) ' + p.pages.join(', ') : 's') + '.';
        const nm = p.custom && p.label ? p.label : (p.type || (p.custom ? 'custom' : 'fade'));
        return 'Add a ' + nm + ' transition ' + (p.after_page ? 'after page ' + p.after_page : (Array.isArray(p.pages) ? 'after page(s) ' + p.pages.join(', ') : 'between every page')) + '.';
      }
    },
    // Business Proposals was removed (2026-11-08). The deployed Kadessa Worker (kadessa-backend/worker.js)
    // may still offer these three actions, so they stay as small stand-ins that explain instead of failing silently.
    // Remove them together with the Worker's proposal tools when the Worker is next redeployed.
    bp_insert_template: {
      risk: 'safe',
      run: function(){ throw new Error('the Business Proposals builder was removed. Open Templates in the left panel of the PDF Editor and pick a Proposal template there'); },
      label: function(){ return 'Add a proposal template (use Templates in the left panel).'; }
    },
    bp_insert_continuation_page: {
      risk: 'safe',
      run: function(){ throw new Error('the Business Proposals builder was removed. Add a blank page and type the text, or use Templates in the left panel'); },
      label: function(){ return 'Add a proposal page (use Templates in the left panel).'; }
    },
    // Saves the Brand Kit (Settings > Brand Kit). Only the fields given change; address, phone,
    // email, website and GST that were saved in Settings are kept.
    bk_set_brand_kit: {
      risk: 'safe',
      run: function(p){
        p = p || {};
        const existing = bkLoad() || {};
        // use_attached_logo: take the logo the person just attached in Kadessa's
        // chat (kept in pdfedRefineState by the attach flow), so Kadessa never
        // has to handle raw image data herself.
        let attached;
        if (p.use_attached_logo === true) {
          attached = pdfedRefineState && pdfedRefineState.logoDataUrl;
          if (!attached) throw new Error('no logo is attached. Use the paperclip in my chat to attach one first');
        }
        bkSave(Object.assign({}, existing, {
          logo: attached ? attached : (p.logo !== undefined ? p.logo : existing.logo),
          company: p.company !== undefined ? p.company : existing.company,
          tagline: p.tagline !== undefined ? p.tagline : existing.tagline
        }));
      },
      label: function(p){
        p = p || {};
        const bits = [];
        if (p.company) bits.push('company name to "' + p.company + '"');
        if (p.tagline) bits.push('tagline to "' + p.tagline + '"');
        if (p.logo || p.use_attached_logo) bits.push('logo');
        return 'Save the Brand Kit' + (bits.length ? ' (' + bits.join(', ') + ')' : '') + '.';
      }
    },
    pdfed_remove_page: { risk: 'confirm', run: function(p){ pdfedQueueRemove(p.idx); }, label: function(p){ return 'Remove page ' + (p.idx+1) + ' from the document. This can be undone with Ctrl+Z.'; } },
    // Opens the real Refine Report modal rather than Kadessa attempting to
    // restructure the document herself -- she can diagnose and suggest,
    // but the actual font/spacing/heading pass always runs through the
    // app's own engine, with the person reviewing options before applying.
    pdfed_open_refine_report: { risk: 'safe', run: function(){ pdfedOpenRefineReportModal(); }, label: function(){ return 'Open Refine Report so you can review and apply it.'; } },
    // Autopilot version of the tool above -- runs the full Refine Report
    // pipeline immediately with the theme/table-width/logo/header choices
    // Kadessa herself decided, no modal, nothing for the person to click. This
    // is what "give me the professional output" / "make this look
    // professional" should call, not pdfed_open_refine_report -- see the
    // ACTIONS section of SYSTEM_PROMPT below for when to use which.
    pdfed_auto_refine_report: {
      risk: 'safe',
      run: async function(p){
        const result = await pdfedRunRefineReportAuto({
          theme: p.theme, align: p.align, sectionIcons: p.section_icons,
          addLogoToHeader: p.add_logo_to_header, logoPosition: p.logo_position,
          watermarkEnabled: p.watermark_enabled, footerEnabled: p.footer_enabled,
          headerTitle: p.header_title, headerSubheading: p.header_subheading,
          headerContact: p.header_contact, headerAddress: p.header_address,
        });
        return result && result.summaryLine;
      },
      label: function(p){
        const themeLabel = (PDFED_REFINE_THEMES[p.theme] || PDFED_REFINE_THEMES.general).label;
        const widthNote = p.align === 'stretch' ? ', tables stretched to full width' : '';
        return 'Refine this into a polished ' + themeLabel + ' report' + widthNote + ' -- applying now, no review step.';
      }
    },
    // "Make me a letterhead" -- reuses this exact same Refine Report engine
    // (see pdfedCreateEmptyLetterhead above) instead of a separate template
    // system: inserts a blank page if none is open, drops the attached
    // logo into the header plus a soft watermark behind the page, and
    // leaves the body empty. Requires a logo already attached in chat --
    // if pdfedCreateEmptyLetterhead throws because none is attached, ask
    // the person to attach one with the paperclip, then call this again.
    pdfed_create_letterhead: {
      risk: 'safe',
      run: async function(p){ return await pdfedCreateEmptyLetterhead(p || {}); },
      label: function(){ return 'Create a blank, watermarked letterhead from your logo (or your saved Brand Kit).'; }
    },

    // ── DAILY-USE RIBBON ACTIONS ─────────────────────────────────────────
    pdfed_rotate_page:  { risk: 'safe',    run: function(p){ pdfedRotatePage(p.direction === 'left' ? -90 : 90); }, label: function(p){ return 'Rotate the current page ' + (p.direction === 'left' ? 'left' : 'right') + ' 90°.'; } },
    pdfed_duplicate_page:{ risk: 'safe',   run: function(){ pdfedDuplicatePage(pdfed.active); }, label: function(){ return 'Duplicate the current page.'; } },
    // Discards every edit made to this page since it was loaded -- genuinely
    // destructive (not just "undo one step"), so this gets a confirm even
    // though the app's own undo history could theoretically claw it back.
    pdfed_revert_page:  { risk: 'confirm', run: function(){ pdfedRevertPage(); }, label: function(){ return 'Revert this page, discarding all edits made to it. This can be undone with Ctrl+Z right after, but not once you\'ve made further changes.'; } },
    // Exports the whole open document as a PDF and triggers the browser
    // download -- the same file pdfedExport() produces when the export
    // modal's defaults (all pages, PDF format, no password) are used, just
    // skipping the modal itself. p.password optionally encrypts the file;
    // p.successLabel optionally customizes the toast (e.g. "Proposal
    // exported and ready to send").
    pdfed_export_pdf: {
      risk: 'safe',
      run: async function(p){ p = p || {}; await pdfedExport(null, p.password || null, null, p.successLabel); },
      label: function(p){
        p = p || {};
        return 'Export the document as a PDF' + (p.password ? ' (password protected)' : '') + ' and download it.';
      }
    },
    pdfed_zoom:          { risk: 'safe',    run: function(p){ pdfedZoom(p.direction === 'out' ? -0.1 : 0.1); }, label: function(p){ return 'Zoom ' + (p.direction === 'out' ? 'out' : 'in') + '.'; } },
    pdfed_zoom_fit:      { risk: 'safe',    run: function(){ pdfedZoomFit(); }, label: function(){ return 'Fit the page to the window.'; } },
    // Deliberately excludes 'redact' from the allowed tool list -- Kadessa has
    // no reach into Redaction, even indirectly through the shared tool
    // switcher. Only these four are ever passed through.
    pdfed_set_tool:      { risk: 'safe',    run: function(p){ var allowed = ['draw','eraser','addtext','link']; if (allowed.indexOf(p.tool) === -1) throw new Error('tool not permitted'); pdfedSetAnnotTool(p.tool); }, label: function(p){ return 'Switch to the ' + p.tool + ' tool.'; } },
    // Selects AND activates a shape tool in one step (mirrors what clicking
    // a shape in the ribbon's dropdown, then the main shape button, does).
    pdfed_select_shape:  { risk: 'safe',    run: function(p){ pdfedShapesSelect(p.shape); pdfedSetAnnotTool(p.shape); }, label: function(p){ return 'Switch to the ' + p.shape + ' shape tool.'; } },

    // Real photo SEARCH, not image generation -- SARVARC's stock photo tool
    // is backed by Pexels, so this finds an actual existing photo matching
    // the query, it doesn't create a new one from scratch. Bypasses the
    // search modal's UI entirely (fetches directly, same endpoint) and
    // reuses pdfedActivateImgGhost's own smart default centering + cascade
    // logic, then immediately bakes it in -- no drag needed, since that
    // default position was already good enough for a person to just click
    // "place" on. If the query returns nothing, throws so the person gets
    // a clear "no results" message instead of a silent no-op.
    // Places the image the person attached in Kadessa's chat (the paperclip) onto
    // the open page as a normal movable picture, using the same ghost/bake path
    // as the stock photo action. The attach flow already stored the file in
    // pdfedRefineState.logoDataUrl, so nothing new has to be uploaded.
    // NOTE: the Worker must also define a tool with this exact name, or Kadessa
    // will never call it (see kadessa-worker-tool-snippet.txt).
    pdfed_insert_attached_image: {
      risk: 'safe',
      run: async function(){
        if (pdfed.active < 0) throw new Error('there is no page open yet, so I will add a blank page first if you ask me to');
        const url = pdfedRefineState && pdfedRefineState.logoDataUrl;
        if (!url) throw new Error('no image is attached. Use the paperclip in my chat to attach one first');
        pdfedActivateImgGhost(url);
        await pdfedBakeImage();
      },
      label: function(){ return 'Place the image you attached onto the current page.'; }
    },
    pdfed_insert_stock_photo: {
      risk: 'safe',
      run: async function(p){
        if (pdfed.active < 0) throw new Error('open a page first');
        const q = String(p.query || '').trim();
        if (!q) throw new Error('no search term given');
        const url = PDFED_STOCK_PROXY_ENDPOINT + '?query=' + encodeURIComponent(q) + '&page=1&per_page=1';
        const res = await fetch(url);
        if (!res.ok) throw new Error('stock photo search failed');
        const data = await res.json();
        const photo = Array.isArray(data.photos) && data.photos[0];
        if (!photo) throw new Error('no photos found for "' + q + '"');
        const large = (photo.src && (photo.src.large2x || photo.src.large || photo.src.original));
        const imgRes = await fetch(large);
        if (!imgRes.ok) throw new Error('could not load the photo');
        const blob = await imgRes.blob();
        const dataUrl = await new Promise(function(resolve, reject){
          const reader = new FileReader();
          reader.onload = function(){ resolve(reader.result); };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        pdfedActivateImgGhost(dataUrl);
        await pdfedBakeImage();
      },
      label: function(p){ return 'Search stock photos for "' + p.query + '" and place the best match.'; }
    },

    // Business Proposals was removed (2026-11-08); see the note on bp_insert_template above.
    pipeline_details_to_proposal: {
      risk: 'safe',
      run: function(){ throw new Error('the Business Proposals builder was removed. Open Templates in the left panel of the PDF Editor and pick a Proposal template, then fill in the details'); },
      label: function(){ return 'Build a proposal (use Templates in the left panel).'; }
    },

    // GUARD (added after Kadessa was observed calling this on the panel the
    // user was ALREADY in -- e.g. asked for "make a pie chart" while
    // sitting in Diagrams & Graphs, and Kadessa replied "I'll switch you to
    // Diagrams & Graphs" instead of just calling dg_set_type). With
    // reasoning_effort forced to "none" for tool calls (see the Worker),
    // navigate_to_panel is the one tool that's ALWAYS offered regardless
    // of context, which makes it an easy low-effort fallback for the
    // model to reach for when it's unsure which panel-specific tool
    // actually does the job -- especially since it was always listed
    // FIRST in the tools array the Worker sends. Two independent fixes:
    // this client-side guard (so a same-panel call surfaces a real
    // message instead of silently doing nothing) and, on the Worker
    // side, an explicit system-prompt rule plus reordering navigate_to_panel
    // to last in the tools array.
    // SHOWCASE: Kadessa's hands on every Showcase control. One call can open it, load a
    // photo, change any mix of settings, move the playhead and export -- because a turn
    // carries a single action, so she collapses a whole request ("make it a sleek 9:16
    // reel with a headline and download it") into one spp_studio call.
    spp_studio: {
      risk: 'safe',
      run: async function(p){
        p = p || {};
        const api = window.sppKadessa;
        if (!api) throw new Error('Showcase is not available here');
        api.open();
        const before = api.snapshot();
        const notes = [];
        if (p.photo && typeof p.photo === 'object'){
          const src = String(p.photo.source || 'page');
          if (src === 'attached'){
            const list = kadessaPendingAttachments.filter(function(a){ return a.kind === 'logo' && a.dataUrl; });
            const entry = list[list.length - 1];
            if (!entry) throw new Error('no photo is attached. Use the paperclip in my chat to attach one first');
            await api.load({ dataUrl: entry.dataUrl, name: entry.name });
          } else {
            await api.load({ which: p.photo.which });
          }
        }
        if (p.photos && typeof p.photos === 'object'){
          let urls = [];
          if (String(p.photos.source || 'attached') === 'page') urls = api.pageImages(p.photos.which || 'all');
          else {
            urls = kadessaPendingAttachments.filter(function(a){ return a.kind === 'logo' && a.dataUrl; }).map(function(a){ return a.dataUrl; });
            if (!urls.length) throw new Error('no photos are attached. Use the paperclip in my chat to attach them first');
          }
          const lr = await api.loadMany(urls, p.photos.mode === 'add' ? 'add' : 'replace');
          notes.push('Showcase now holds ' + lr.total + ' photo' + (lr.total === 1 ? '' : 's') + '.' + (lr.dropped ? ' It keeps up to 12, so ' + lr.dropped + ' did not fit.' : ''));
        }
        if (p.gallery && typeof p.gallery === 'object'){
          const did = api.editGallery(p.gallery);
          if (did.length) notes.push('I ' + did.join(', ') + '.');
        }
        const r = api.configure(p.settings || {});
        if (r.skipped.length) notes.push('I skipped ' + r.skipped.join('; ') + '.');
        let tx = null;
        if (p.texts && typeof p.texts === 'object' && api.texts){
          tx = api.texts(p.texts);
          if (tx.did.length) notes.push('I ' + tx.did.join(', ') + '. Showcase now has ' + tx.total + ' extra text' + (tx.total === 1 ? '' : 's') + '.');
          if (tx.skipped.length) notes.push('I skipped: ' + tx.skipped.join('; ') + '.');
        }
        if (api.hasCut() || (p.photo && typeof p.photo === 'object')) api.flushCut();
        if (p.playback) api.setPlayback(String(p.playback));
        if (p.time !== undefined && p.time !== null && p.time !== '') api.seek(p.time);
        if (p.compare !== undefined) api.setCompare(p.compare === true || p.compare === 'true');
        const tr = p.tour ? api.tour(p.tour.motions, p.tour.secs_each) : null;
        if (p.tour && !tr) notes.push('None of those motions fit the current layout, so I left the motion as it was.');
        if ((Object.keys(r.applied).length || tr || (tx && tx.changed)) && typeof pushKadessaAppHistory === 'function'){
          const after = api.snapshot();
          if (tr) after.o[tr.key] = tr.last;
          pushKadessaAppHistory({
            label: 'Showcase settings (Kadessa)',
            undo: function(){ api.restore(before); toast('Showcase settings put back', 'info'); },
            redo: function(){ api.restore(after); }
          });
        }
        const ctx = api.context();
        if (ctx.photo && r.applied && (r.applied.ratio || r.applied.fit || p.photo)){
          const sh = ctx.photo.fillModeSharpness[ctx.settings.ratio];
          if (ctx.settings.fit === 'fill' && sh && sh !== 'sharp') notes.push('Heads up: this photo is ' + ctx.photo.originalSize[0] + ' x ' + ctx.photo.originalSize[1] + ', so a ' + ctx.settings.ratio + ' export will be ' + sh + ' and may look soft.');
          if (ctx.settings.fit === 'product' && ctx.photo.backgroundLooksBusy && ctx.settings.cutout) notes.push('The photo background looks busy, so the cutout may be rough. Say the word and I will switch to Fill to edges instead.');
        }
        if (p.output){
          let kind = String(p.output);
          if (kind === 'live' && !(typeof pdfed !== 'undefined' && pdfed.active >= 0 && pdfed.pages[pdfed.active])){
            kind = 'place'; notes.push('No page is open, so I placed it as a still on a new page instead of a live clip.');
          }
          if (kind === 'form-image' || kind === 'form-video') notes.push(await window.sppSendToForm(p.form, kind === 'form-video'));
          else await api.output(kind);
        }
        return notes.length ? { say: notes.join(' ') } : null;
      },
      label: function(p){
        p = p || {};
        const bits = [];
        if (p.photo) bits.push('load ' + (p.photo.source === 'attached' ? 'the attached photo' : 'the photo from the page'));
        const st = p.settings || {};
        const n = Object.keys(st).length;
        if (n) bits.push('adjust ' + n + ' Showcase setting' + (n === 1 ? '' : 's'));
        if (p.photos) bits.push('load the photos');
        if (p.gallery) bits.push('arrange the photos');
        if (p.texts) bits.push('write the texts');
        if (p.tour) bits.push('preview the motions');
        if (p.playback || p.time !== undefined) bits.push('control playback');
        if (p.output) bits.push({ png: 'download a PNG', video: 'record the video', place: 'place it on the page', live: 'place it as a live clip', 'form-image': 'add it to the form gallery as an image', 'form-video': 'add it to the form gallery as a video' }[p.output] || 'export');
        return 'In Showcase: ' + (bits.length ? bits.join(', ') : 'open it') + '.';
      }
    },
    spp_reset: {
      risk: 'confirm',
      run: function(){
        const api = window.sppKadessa;
        if (!api) throw new Error('Showcase is not available here');
        api.open();
        const before = api.snapshot();
        api.reset();
        if (api.hasCut()) api.flushCut();
        if (typeof pushKadessaAppHistory === 'function'){
          const after = api.snapshot();
          pushKadessaAppHistory({
            label: 'Reset Showcase settings (Kadessa)',
            undo: function(){ api.restore(before); toast('Showcase settings put back', 'info'); },
            redo: function(){ api.restore(after); }
          });
        }
      },
      label: function(){ return 'Reset every Showcase setting back to its default. Your photo stays.'; }
    },
    spp_close: {
      risk: 'safe',
      run: function(){ if (window.sppKadessa) window.sppKadessa.close(); },
      label: function(){ return 'Close Showcase.'; }
    },
    suggest_modules: {
      risk: 'safe',
      run: function(p){ if (!window.kadessaSuggest) throw new Error('suggestions are not available on this screen'); window.kadessaSuggest.render(p); },
      label: function(){ return 'Suggest tools.'; }
    },
    navigate_to_panel: {
      risk: 'safe',
      run: function(p){
        var map = { 'Dashboard': 'dashboard', 'PDF Editor': 'pdfeditor', 'Extract Images': 'extract', 'Data Arrangement': 'dataarrange', 'Make Forms': 'makeforms', 'Diagrams & Graphs': 'diagrams', 'Redact PII': 'redact' };
        var sec = map[p.panel];
        if (!sec) throw new Error('unknown panel "' + p.panel + '"');
        if (sec === unifiedActiveSection()){
          // Already here -- navigating again is a silent no-op that would
          // otherwise look like Kadessa did nothing at all. Throw so the
          // caller surfaces a real line instead, and nudge toward
          // actually finishing the request.
          throw new Error("you're already in " + p.panel + ", so there's nothing to switch. Tell me what you'd like changed here and I'll do it directly");
        }
        navigate(sec);
      },
      label: function(p){ return 'Open ' + p.panel + '.'; }
    }
  };

  // ===========================================================================
  // KADESSA ON-PAGE ANIMATION LAYER (build 309)
  // Every action she runs goes through kfxRun(): she MARKS the spot (a ring and
  // a small Kadessa label on whatever she is about to touch), MAKES the change,
  // then SETTLES (the ring glides to the new position, a dashed ghost is left at
  // the old one, new things reveal). Purely visual: it never edits the page, it
  // only reads element positions and adds short-lived overlay nodes / classes,
  // and any hiccup here falls straight through to the plain action.
  // ===========================================================================
  const kfxSleep = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  function kfxReduced(){ try{ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
  let kfxLayerEl = null;
  function kfxLayer(){
    if (!kfxLayerEl || !kfxLayerEl.isConnected){
      kfxLayerEl = document.createElement('div');
      kfxLayerEl.id = 'kadessa-fx-layer';
      document.body.appendChild(kfxLayerEl);
    }
    return kfxLayerEl;
  }
  function kfxValid(b){ return !!b && b.w > 2 && b.h > 2; }
  function kfxBoxOf(el){ const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  // One box around a set of elements, optionally trimmed to a scroll container
  // and always trimmed to the window, so a tall column never draws off-screen.
  function kfxUnion(els, clipEl){
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, n = 0;
    (els || []).forEach(function(el){
      if (!el || !el.getBoundingClientRect) return;
      const b = kfxBoxOf(el);
      if (b.w < 1 || b.h < 1) return;
      n++; x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h);
    });
    if (!n) return null;
    if (clipEl && clipEl.getBoundingClientRect){
      const c = kfxBoxOf(clipEl);
      x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); x2 = Math.min(x2, c.x + c.w); y2 = Math.min(y2, c.y + c.h);
    }
    x1 = Math.max(x1, 0); y1 = Math.max(y1, 0); x2 = Math.min(x2, window.innerWidth); y2 = Math.min(y2, window.innerHeight);
    if (x2 <= x1 || y2 <= y1) return null;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function kfxPlace(node, b){
    const pad = 4;
    node.style.left = (b.x - pad) + 'px'; node.style.top = (b.y - pad) + 'px';
    node.style.width = (b.w + pad * 2) + 'px'; node.style.height = (b.h + pad * 2) + 'px';
    node.classList.toggle('below', b.y < 34);
  }
  function kfxMakeRing(b){
    const d = document.createElement('div');
    d.className = 'kfx-ring';
    const t = document.createElement('span');
    t.className = 'kfx-tag'; t.textContent = 'Kadessa';
    const sw = document.createElement('span');
    sw.className = 'kfx-sw';
    d.appendChild(sw);
    d.appendChild(t);
    kfxPlace(d, b);
    kfxLayer().appendChild(d);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ d.classList.add('on'); }); });
    return d;
  }
  function kfxMakeGhost(b){
    const g = document.createElement('div');
    g.className = 'kfx-ghost';
    g.style.left = (b.x - 4) + 'px'; g.style.top = (b.y - 4) + 'px';
    g.style.width = (b.w + 8) + 'px'; g.style.height = (b.h + 8) + 'px';
    kfxLayer().appendChild(g);
    return g;
  }
  function kfxDropGhost(g){
    setTimeout(function(){ g.classList.add('gone'); }, 500);
    setTimeout(function(){ if (g.parentNode) g.parentNode.removeChild(g); }, 1300);
  }
  function kfxDismiss(ring){
    if (!ring) return;
    try{ (ring._spots || []).forEach(function(el){ el.classList.remove('kfx-spot'); }); }catch(e){}
    ring.classList.remove('on');
    setTimeout(function(){ if (ring.parentNode) ring.parentNode.removeChild(ring); }, 320);
  }
  function kfxClearAll(){
    try{ const l = document.getElementById('kadessa-fx-layer'); if (l) l.innerHTML = ''; }catch(e){}
    try{ document.querySelectorAll('.kfx-spot').forEach(function(el){ el.classList.remove('kfx-spot'); }); }catch(e){}
  }
  async function kfxEnsureVisible(els){
    const el = els && els[0];
    if (!el || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect();
    const out = r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth;
    if (out){
      try{ el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); }catch(e){}
      await kfxSleep(420);
    }
  }
  function kfxMoved(a, b){ return Math.abs(a.x - b.x) > 3 || Math.abs(a.y - b.y) > 3 || Math.abs(a.w - b.w) > 3 || Math.abs(a.h - b.h) > 3; }
  function kfxTimedClass(el, cls, ms){ el.classList.add(cls); setTimeout(function(){ el.classList.remove(cls); }, ms); }

  // ---- where she is: scope strip + divider + per-card location line ----------
  const KFX_AREA_NAMES = { pdfeditor: 'PDF Editor', dataarrange: 'Data Arrangement', makeforms: 'Make Forms', diagrams: 'Diagrams & Graphs', redact: 'Redaction', dashboard: 'Dashboard', extract: 'Extract', savedsessions: 'Saved sessions' };
  function kfxAreaInfo(){
    let sec = '';
    try{ sec = kadessaSectionNow() || ''; }catch(e){}
    let area = KFX_AREA_NAMES[sec] || 'Workspace';
    let obj = '';
    try{
      if (window.sppKadessa && window.sppKadessa.isOpen && window.sppKadessa.isOpen()) area = 'Showcase';
      else if (sec === 'dataarrange' && typeof daGetActive === 'function'){ const ds = daGetActive(); obj = ds && ds.name ? String(ds.name) : ''; }
      else if (sec === 'pdfeditor' && typeof pdfed !== 'undefined' && pdfed.pages && pdfed.pages.length){
        const nm = (pdfed.file && pdfed.file.name) ? String(pdfed.file.name).replace(/\.(pdf|docx?|xlsx?|csv)$/i, '') : 'Document';
        obj = nm + ', page ' + (pdfed.active + 1);
      }
      else if (sec === 'makeforms'){ const ti = document.getElementById('mfFormTitleInput'); obj = ti && ti.value ? String(ti.value) : ''; }
    }catch(e){}
    return { sec: sec, area: area, obj: obj };
  }
  let kfxScopeText = '';
  function kadessaUpdateScope(){
    const el = document.getElementById('kadessa-scope-area');
    if (!el) return;
    const i = kfxAreaInfo();
    const key = i.area + '|' + i.obj;
    if (key === kfxScopeText) return;
    kfxScopeText = key;
    el.style.opacity = 0;
    setTimeout(function(){
      el.textContent = '';
      el.appendChild(document.createTextNode('In '));
      const a = document.createElement('b'); a.textContent = i.area; el.appendChild(a);
      if (i.obj){ el.appendChild(document.createTextNode(' on ')); const o = document.createElement('b'); o.textContent = i.obj; el.appendChild(o); }
      el.style.opacity = 1;
    }, 180);
  }
  setInterval(function(){ try{ kadessaUpdateScope(); }catch(e){} }, 700);
  setTimeout(function(){ try{ kadessaUpdateScope(); }catch(e){} }, 150);
  function kfxAddDivider(text){
    const d = document.createElement('div');
    d.className = 'kadessa-divider';
    d.textContent = text;
    thread.appendChild(d);
    thread.scrollTop = thread.scrollHeight;
  }
  function kfxLoc(action){
    const t = action.type, p = action.params || {};
    const n1 = function(v){ return (typeof v === 'number' && isFinite(v)) ? v + 1 : null; };
    try{
      if (/^da_/.test(t)){
        const ds = (typeof daGetActive === 'function') ? daGetActive() : null;
        const head = function(ci){ return (ds && ds.headers && ds.headers[ci] != null) ? String(ds.headers[ci]) : ('column ' + (ci + 1)); };
        if (t === 'da_add_row') return 'bottom row';
        if (t === 'da_add_column') return 'new column on the right';
        if (t === 'da_update_cell' && n1(p.rowIdx) && n1(p.colIdx) != null) return 'row ' + n1(p.rowIdx) + ', ' + head(p.colIdx);
        if (t === 'da_delete_row' && n1(p.rowIdx)) return 'row ' + n1(p.rowIdx);
        if (t === 'da_delete_column' && n1(p.colIdx)) return head(p.colIdx) + ' column';
        if (t === 'da_highlight_rows' && Array.isArray(p.rowIdxs)) return p.rowIdxs.length === 1 ? 'row ' + (p.rowIdxs[0] + 1) : p.rowIdxs.length + ' rows';
        if (t === 'da_highlight_columns' && Array.isArray(p.colIdxs)) return p.colIdxs.length === 1 ? head(p.colIdxs[0]) + ' column' : p.colIdxs.length + ' columns';
        if (t === 'da_highlight_cells' && Array.isArray(p.cells)) return p.cells.length + ' cell' + (p.cells.length === 1 ? '' : 's');
        return '';
      }
      if (/^pdfed_|^bp_|^bk_/.test(t) && typeof pdfed !== 'undefined' && pdfed.pages && pdfed.pages.length){
        const tg = kfxPdfTarget(p, kfxPdfPref(t));
        return 'page ' + (pdfed.active + 1) + (tg ? ', ' + tg.kind : '');
      }
    }catch(e){}
    return '';
  }
  function kfxWhereText(action){
    const i = kfxAreaInfo();
    if (action.type === 'navigate_to_panel') return 'Moving from ' + i.area;
    if (/^pipeline_/.test(action.type)) return 'Moving from ' + i.area;
    const loc = kfxLoc(action);
    if (/^pdfed_|^bp_|^bk_/.test(action.type)) return loc ? loc.charAt(0).toUpperCase() + loc.slice(1) : (i.obj || i.area);
    const base = i.obj || i.area;
    return loc ? base + ', ' + loc : base;
  }
  function kfxAddWhere(card, action){
    try{
      const w = document.createElement('div');
      w.className = 'kadessa-act-where';
      w.textContent = kfxWhereText(action);
      if (!w.textContent) return;
      card.el.querySelector('.kadessa-act-body').appendChild(w);
    }catch(e){}
  }

  // ---- target finders --------------------------------------------------------
  const KFX_PDF_SEL = { image: '.pdfed-placed-img', text: '.pdfed-placed-text', table: '.pdfed-placed-table' };
  const KFX_PDF_ALL = '.pdfed-placed-img, .pdfed-placed-text, .pdfed-placed-table, .pdfed-placed-shape';
  function kfxPdfOpen(){ return typeof pdfed !== 'undefined' && pdfed.pages && pdfed.pages.length && pdfed.active >= 0; }
  function kfxPdfPref(t){
    if (/image|reshape|clear_live|opacity|arrange/.test(t)) return 'image';
    if (/table/.test(t)) return 'table';
    if (/text/.test(t)) return 'text';
    return '';
  }
  // Which placed item she means, using the same finders the action itself uses.
  function kfxPdfTarget(p, pref){
    if (!kfxPdfOpen()) return null;
    let ap = null;
    try{ ap = pdfedKadessaActivePage(p); }catch(e){ return null; }
    if (!ap || ap.idx !== pdfed.active) return null;
    try{ const c = pdfedKadessaFindPlaced(ap.pg, p); if (c && c.item) return { kind: c.kind, id: c.item.id }; }catch(e){}
    try{ if (pref === 'image'){ const it = pdfedKadessaFindImage(ap.pg, p); if (it) return { kind: 'image', id: it.id }; } }catch(e){}
    try{ if (pref === 'text'){ const it = pdfedKadessaFindPlacedText(ap.pg, p); if (it) return { kind: 'text', id: it.id }; } }catch(e){}
    try{ if (pref === 'table'){ const it = pdfedKadessaFindPlacedTable(ap.pg, p); if (it) return { kind: 'table', id: it.id }; } }catch(e){}
    return null;
  }
  function kfxPdfEl(tg){
    if (!tg || !KFX_PDF_SEL[tg.kind] || tg.id == null) return null;
    const id = (window.CSS && CSS.escape) ? CSS.escape(String(tg.id)) : String(tg.id).replace(/"/g, '');
    return document.querySelector(KFX_PDF_SEL[tg.kind] + '[data-id="' + id + '"]');
  }
  function kfxPdfCanvas(){ const c = document.getElementById('pdfedPageCanvas'); return c && c.offsetWidth > 0 ? [c] : []; }
  function kfxPdfAllIds(){
    const s = {};
    document.querySelectorAll(KFX_PDF_ALL).forEach(function(el){ if (el.dataset && el.dataset.id) s[el.dataset.id] = 1; });
    return s;
  }
  function kfxDaWrap(){ return document.getElementById('daGridWrap'); }
  function kfxDaCells(rows, cols, withHead){
    const w = kfxDaWrap(); if (!w) return [];
    const rs = rows ? new Set(rows.map(String)) : null, cs = cols ? new Set(cols.map(String)) : null;
    const out = [];
    w.querySelectorAll('td[data-r][data-c]').forEach(function(td){
      if (rs && !rs.has(td.dataset.r)) return;
      if (cs && !cs.has(td.dataset.c)) return;
      out.push(td);
    });
    if (withHead && cols){
      const tr = w.querySelector('thead tr:nth-child(2)');
      if (tr) cols.forEach(function(ci){ const th = tr.children[ci + 1]; if (th) out.unshift(th); });
    }
    return out;
  }
  function kfxDaTable(){ const w = kfxDaWrap(); return w ? w.querySelector('table.da-table') : null; }
  function kfxDaSnapshot(){
    const w = kfxDaWrap(), snap = {};
    if (!w) return snap;
    const tds = w.querySelectorAll('td[data-r][data-c]');
    if (tds.length > 4000) return null;
    tds.forEach(function(td){ snap[td.dataset.r + '_' + td.dataset.c] = td.outerHTML; });
    return snap;
  }
  function kfxMainEl(sec){
    const sel = { pdfeditor: '#pdfedPageCanvas', dataarrange: '#daGridWrap table.da-table', diagrams: '#dgCanvasHolder', makeforms: '#mfPreviewPage' }[sec];
    const el = sel ? document.querySelector(sel) : null;
    return el && el.offsetWidth > 0 ? [el] : [];
  }

  // ---- plans: what to mark before, what to mark after, and how -------------------
  // plan = { pre(ctx) -> els, after(ctx) -> els, before() -> ctx, sweep, reveal, spot, clip }
  function kfxPlan(action){
    const t = action.type, p = action.params || {};
    const sec = (function(){ try{ return kadessaSectionNow() || ''; }catch(e){ return ''; } })();

    // ----- Data Arrangement -----
    if (/^da_/.test(t)){
      if (sec !== 'dataarrange' && t !== 'da_create_table' && t !== 'da_create_table_from_template') {
        // daEnsureVisible() will bring her there; mark after.
      }
      const clip = function(){ return kfxDaWrap(); };
      const rowsOf = function(arr){ return Array.isArray(arr) ? arr : []; };
      if (t === 'da_add_row') return { sweep: true, rowin: true, clipFn: clip,
        before: function(){ const w = kfxDaWrap(); return { n: w ? w.querySelectorAll('tbody tr').length : 0 }; },
        after: function(c){ const w = kfxDaWrap(); if (!w) return []; const trs = w.querySelectorAll('tbody tr'); if (!trs.length) return []; const from = Math.min(c.n, trs.length - 1); return Array.prototype.slice.call(trs, from); } };
      if (t === 'da_add_column') return { sweep: true, clipFn: clip,
        before: function(){ const w = kfxDaWrap(); const tr = w && w.querySelector('thead tr:nth-child(2)'); return { n: tr ? tr.children.length : 0 }; },
        after: function(){ const w = kfxDaWrap(); const tr = w && w.querySelector('thead tr:nth-child(2)'); if (!tr || tr.children.length < 2) return []; const ci = tr.children.length - 2; return kfxDaCells(null, [ci], true); } };
      if (t === 'da_update_cell') return { spot: true, clipFn: clip,
        pre: function(){ return kfxDaCells([p.rowIdx], [p.colIdx], false); },
        after: function(){ return kfxDaCells([p.rowIdx], [p.colIdx], false); } };
      if (t === 'da_delete_row') return { clipFn: clip, gone: true, pre: function(){ return kfxDaCells([p.rowIdx], null, false); }, after: function(){ return []; } };
      if (t === 'da_delete_column') return { clipFn: clip, gone: true, pre: function(){ return kfxDaCells(null, [p.colIdx], true); }, after: function(){ return []; } };
      if (t === 'da_highlight_rows') return { spot: true, clipFn: clip,
        pre: function(){ return kfxDaCells(rowsOf(p.rowIdxs), null, false); },
        after: function(){ return kfxDaCells(rowsOf(p.rowIdxs), null, false); } };
      if (t === 'da_highlight_columns') return { spot: true, clipFn: clip,
        pre: function(){ return kfxDaCells(null, rowsOf(p.colIdxs), true); },
        after: function(){ return kfxDaCells(null, rowsOf(p.colIdxs), true); } };
      if (t === 'da_highlight_cells'){
        const cells = rowsOf(p.cells);
        const pick = function(){ const w = kfxDaWrap(); if (!w) return []; const keys = new Set(cells.map(function(c){ return c.rowIdx + '_' + c.colIdx; })); return Array.prototype.filter.call(w.querySelectorAll('td[data-r][data-c]'), function(td){ return keys.has(td.dataset.r + '_' + td.dataset.c); }); };
        return { spot: true, clipFn: clip, pre: pick, after: pick };
      }
      if (t === 'da_highlight_by_condition' || t === 'da_highlight_top_bottom' || t === 'da_remove_highlight') return { spot: true, clipFn: clip,
        before: function(){ return { snap: kfxDaSnapshot() }; },
        after: function(c){
          const w = kfxDaWrap(); if (!w) return [];
          if (!c.snap) return kfxDaTable() ? [kfxDaTable()] : [];
          const out = [];
          w.querySelectorAll('td[data-r][data-c]').forEach(function(td){ if (c.snap[td.dataset.r + '_' + td.dataset.c] !== td.outerHTML) out.push(td); });
          return out.length ? out : (kfxDaTable() ? [kfxDaTable()] : []);
        } };
      if (t === 'da_create_table' || t === 'da_create_table_from_template') return { sweep: true, rowin: true, clipFn: clip, after: function(){ const tb = kfxDaTable(); return tb ? [tb] : []; } };
      if (t === 'da_set_filter' || t === 'da_clear_filter' || t === 'da_set_dropdown' || t === 'da_remove_dropdown' || t === 'da_link_tables') return { clipFn: clip, after: function(){ const tb = kfxDaTable(); return tb ? [tb] : []; } };
      return null;
    }

    // ----- PDF Editor -----
    if (/^pdfed_|^bp_|^bk_/.test(t)){
      const itemMove = /^pdfed_(move_item|resize_image|resize_text|resize_table|set_opacity|arrange_layer|reshape_image|apply_image_design|clear_live_look|style_specific_text|set_text_fill|resolve_overlaps)$/;
      if (itemMove.test(t)){
        const pref = kfxPdfPref(t);
        const wantAll = (t === 'pdfed_resolve_overlaps') || ((t === 'pdfed_apply_image_design' || t === 'pdfed_reshape_image') && (p.target === 'all' || p.target === undefined) && !p.id && (p.which === undefined || p.which === null || p.which === ''));
        const find = function(){
          if (!kfxPdfOpen()) return [];
          if (wantAll){ const sel = t === 'pdfed_resolve_overlaps' ? KFX_PDF_ALL : KFX_PDF_SEL.image; return Array.prototype.slice.call(document.querySelectorAll(sel)); }
          const tg = kfxPdfTarget(p, pref); const el = kfxPdfEl(tg); return el ? [el] : [];
        };
        return { before: function(){ return {}; }, pre: find, after: function(){ const f = find(); return f.length ? f : kfxPdfCanvas(); } };
      }
      if (/^pdfed_(insert_table|create_table|add_text_to_page|insert_attached_image|insert_stock_photo)$/.test(t)) return { sweep: true, reveal: true,
        before: function(){ return { ids: kfxPdfAllIds() }; },
        after: function(c){ const out = []; document.querySelectorAll(KFX_PDF_ALL).forEach(function(el){ if (el.dataset && el.dataset.id && !c.ids[el.dataset.id]) out.push(el); }); return out.length ? out : kfxPdfCanvas(); } };
      if (/^pdfed_(rotate_page|remove_page|resize_canvas|set_canvas_gradient|pick_canvas_style|translate_pages|revert_page|set_page_transition)$/.test(t)) return { sweep: true, pre: kfxPdfCanvas, after: kfxPdfCanvas };
      if (/^pdfed_(insert_page|duplicate_page|auto_refine_report|create_letterhead|make_editable)$/.test(t) || /^bp_/.test(t)) return { sweep: true, after: kfxPdfCanvas };
      return null;
    }

    // ----- Diagrams & Graphs, Make Forms -----
    if (/^dg_/.test(t)){
      if (t === 'dg_export' || t === 'dg_push_tabs') return null; // the push moves to the editor itself
      const holder = function(){ const h = document.getElementById('dgCanvasHolder'); return h && h.offsetWidth > 0 ? [h] : []; };
      const builds = /^dg_(build_chart|build_diagram|build_map|chart_from_table|load_template|flow_template|set_mode)$/.test(t);
      return builds ? { sweep: true, after: holder } : { pre: holder, after: holder };
    }
    if (/^mf_/.test(t)){
      if (/^mf_(publish_form|sync_responses|export_responses_to_da)$/.test(t)) return null;
      const prev = function(){ const h = document.getElementById('mfPreviewPage') || document.getElementById('mfPreviewPanel'); return h && h.offsetWidth > 0 ? [h] : []; };
      const makes = /^mf_(create_form|create_from_template|add_field)$/.test(t);
      return makes ? { sweep: true, after: prev } : { pre: prev, after: prev };
    }
    if (/^pipeline_/.test(t)) return { sweep: true, afterNewArea: true, after: function(){ let s = ''; try{ s = kadessaSectionNow() || ''; }catch(e){} return kfxMainEl(s); } };
    return null;
  }

  // ---- the three beats -----------------------------------------------------------
  async function kfxRun(action, runner, fast){
    let plan = null;
    try{ plan = kfxPlan(action); }catch(e){ plan = null; }
    if (!plan || kfxReduced()) return await runner();
    let ring = null, beforeBox = null, ctx = {};
    try{
      if (plan.before) ctx = plan.before() || {};
      const pre = plan.pre ? plan.pre(ctx) : [];
      if (pre && pre.length){
        await kfxEnsureVisible(pre);
        const clipEl = plan.clipFn ? plan.clipFn() : null;
        beforeBox = kfxUnion(pre, clipEl);
        if (kfxValid(beforeBox)){
          ring = kfxMakeRing(beforeBox);
          ring._spots = [];
          await kfxSleep(fast ? 160 : 420);
        }
      }
    }catch(e){ ring = null; beforeBox = null; }
    const result = await runner();
    try{
      const failed = (typeof result === 'string' && /^Couldn't complete that/.test(result)) || kadessaLastCancelled;
      if (failed){ kfxDismiss(ring); return result; }
      await kfxSleep(70); // let the module redraw
      await kfxSettle(plan, ctx, ring, beforeBox, fast);
    }catch(e){
      kfxDismiss(ring);
    }
    return result;
  }
  async function kfxSettle(plan, ctx, ring, beforeBox, fast){
    const hold = fast ? 320 : 520;
    const afterEls = plan.after ? (plan.after(ctx) || []) : [];
    if (plan.gone || !afterEls.length){
      // Something was removed: let the ring close over the spot where it was.
      if (ring){ await kfxSleep(fast ? 160 : 300); kfxDismiss(ring); }
      return;
    }
    await kfxEnsureVisible(afterEls);
    const clipEl = plan.clipFn ? plan.clipFn() : null;
    const afterBox = kfxUnion(afterEls, clipEl);
    if (!kfxValid(afterBox)){ kfxDismiss(ring); return; }
    if (plan.reveal) afterEls.forEach(function(el){ kfxTimedClass(el, 'kfx-reveal', 900); });
    if (plan.rowin){
      const rows = [];
      afterEls.forEach(function(el){ if (el.tagName === 'TR') rows.push(el); else if (el.querySelectorAll) el.querySelectorAll('tbody tr').forEach(function(r){ rows.push(r); }); });
      rows.forEach(function(r, i){ r.style.setProperty('--kfx-d', Math.min(i, 24) * 45 + 'ms'); kfxTimedClass(r, 'kfx-rowin', 1700); });
    }
    if (!ring){
      ring = kfxMakeRing(afterBox);
      ring._spots = [];
      await kfxSleep(fast ? 380 : 760);
    } else if (beforeBox && kfxMoved(beforeBox, afterBox)){
      const g = kfxMakeGhost(beforeBox);
      kfxPlace(ring, afterBox);
      await kfxSleep(fast ? 300 : 600);
      kfxDropGhost(g);
    } else {
      await kfxSleep(fast ? 160 : 380);
    }
    if (plan.spot){
      afterEls.forEach(function(el){ if (el.tagName === 'TD' || el.tagName === 'TH'){ el.classList.add('kfx-spot'); ring._spots.push(el); } });
    }
    ring.classList.add('done');
    await kfxSleep(hold);
    kfxDismiss(ring);
  }

  async function kadessaExecuteAction(action){
    if (!action || !action.type) return null;
    const entry = KADESSA_ACTIONS[action.type];
    if (!entry) return "(Kadessa suggested an action I don't recognize yet: " + action.type + ")";
    try{
      if (entry.risk === 'confirm'){
        const ok = await sarvarcModalConfirm('Let Kadessa do this?', entry.label(action.params || {}), 'Do it');
        if (!ok){ kadessaLastCancelled = true; return null; } // silent cancel, the card shows it as Skipped
      }
      const ran = await entry.run(action.params || {});
      // Build 278: move / layer / overlap actions make choices the reply could not know in
      // advance (an auto-picked opacity, an item kept inside the page), so they hand back a
      // short line to post. Every other action stays silent on success.
      if (ran && typeof ran === 'object' && typeof ran.say === 'string' && ran.say) return ran.say;
      return null; // success is otherwise silent -- the workspace UI updating IS the confirmation
    } catch(e){
      return "Couldn't complete that -- " + (e && e.message ? e.message : 'something went wrong') + ".";
    }
  }

  // GUARD (added after Kadessa was observed building a Form when the person
  // asked for a Table, and occasionally the reverse). Make Forms and Data
  // Arrangement are two completely different modules here -- unlike the
  // navigate_to_panel guard above, where the wrong tool call is a silent
  // no-op, picking mf_create_form instead of da_create_table (or vice
  // versa) actually builds the WRONG artifact and leaves it sitting on
  // screen looking like a real answer. The Worker's own system prompt is
  // the first line of defense (it now spells out the table/columns vs
  // form/fields distinction explicitly -- see the tool-doc comments
  // above), but this is a client-side safety net that doesn't depend on
  // the model getting that right every time: if the user's own words in
  // THIS turn unambiguously named one and only one of "table" / "form"
  // (or a close synonym), and the tool Kadessa picked builds the other one,
  // we refuse to run it rather than silently creating the wrong thing.
  // A message that mentions neither word, or mentions both (e.g. "turn
  // this form's responses into a table" -- a legitimate mf_export_
  // responses_to_da request), is left alone; this only fires on a clean,
  // one-sided mismatch.
  function kadessa_tableFormMismatch(actionType, userText){
    const creates = {
      mf_create_form: 'form', mf_create_from_template: 'form',
      da_create_table: 'table', da_create_table_from_template: 'table'
    };
    const kind = creates[actionType];
    if (!kind) return null;
    const t = String(userText || '').toLowerCase();
    const saysTable = /\btables?\b|\bspreadsheet\b|\btracker\b/.test(t);
    const saysForm  = /\bforms?\b|\bsurveys?\b|\bquestionnaires?\b|\bsign[\s-]?up sheet\b/.test(t);
    if (kind === 'form' && saysTable && !saysForm){
      return "you asked for a table, not a form -- Make Forms and Data Arrangement are different tools here, so I stopped before building the wrong one. Ask again (\"make me a table with ...\") and I'll build it in Data Arrangement instead.";
    }
    if (kind === 'table' && saysForm && !saysTable){
      return "you asked for a form, not a table -- Make Forms and Data Arrangement are different tools here, so I stopped before building the wrong one. Ask again (\"make me a form with ...\") and I'll build it there instead.";
    }
    return null;
  }

  // GUARD (added after Kadessa was asked to analyse and summarise a table in Data
  // Arrangement and instead opened Diagrams & Graphs and fired five chart builds nobody asked
  // for). Rule: stay in the panel the person is in. Charting tools, or a switch to Diagrams &
  // Graphs, only run when the person's own words in THIS turn ask for a visual (chart, graph,
  // plot, diagram, map, pie and so on) or they are already standing in Diagrams & Graphs.
  // Analysing, summarising, comparing and "what should I look at" are answered in chat.
  // GUARD: three different things are called "tab" or "table" (Data Arrangement table tabs, Diagrams & Graphs chart tabs, a table
  // placed on a PDF page). da_rename_tab and da_move_tab only touch the first. The Worker prompt says the same; this is the
  // safety net that does not depend on the model getting it right: if the person's own words in THIS turn clearly point at one of
  // the other two, the tab tools refuse and say what to do instead. A message that also says table / sheet / Data Arrangement is left alone.
  function kadessa_tabMismatch(action, userText){
    if (!action || !action.type) return null;
    var t = String(userText || '').toLowerCase();
    var isTabTool = action.type === 'da_rename_tab' || action.type === 'da_move_tab';
    var saysData = /\b(tables?|sheets?|spreadsheets?|data arrangement|data tab)\b/.test(t);
    var inDiagrams = false;
    try{ inDiagrams = typeof unifiedActiveSection === 'function' && unifiedActiveSection() === 'diagrams'; }catch(e){}
    if (isTabTool){
      var saysChart = /\b(charts?|graphs?|diagrams?|plots?|visuals?|flow\s?charts?|maps?)\b/.test(t);
      if ((saysChart || inDiagrams) && !saysData){
        return "that sounds like a chart tab in Diagrams & Graphs, and I can't rename or reorder those. I only change the table tabs in Data Arrangement. Double click a chart tab to rename it. If you meant a table tab, say \"the Sales table tab\" and I'll do it.";
      }
      // The word table does not excuse this one: "move the pricing table to the top of this page" is the PDF. Only the word tab does.
      if (action.type === 'da_move_tab' && /\b(pdf|slides?|on (the|this) page|on page|top of (the|this) page|bottom of (the|this) page|page \d+)\b/.test(t) && !/\btabs?\b/.test(t) && !/\bdata arrangement\b/.test(t)){
        return "that sounds like moving a table on a PDF page, not reordering the tabs in Data Arrangement. Tell me where on the page it should go and I'll move it there.";
      }
    }
    if (action.type === 'pdfed_move_item' && /\btabs?\b/.test(t) && !/\b(pdf|on (the|this) page|page \d+)\b/.test(t)){
      try{ if (typeof unifiedActiveSection === 'function' && unifiedActiveSection() === 'dataarrange') return "you talked about a tab, and I move items on a PDF page only. To reorder the table tabs in Data Arrangement, say which tab goes where, for example \"move Costs before Sales\"."; }catch(e){}
    }
    return null;
  }

  function kadessa_vizWithoutAsk(action, userText){
    if (!action || !action.type) return null;
    var isViz = (/^dg_/.test(action.type) && action.type !== 'dg_push_tabs') || // pushing charts that already exist is not building one
      (action.type === 'navigate_to_panel' && action.params && action.params.panel === 'Diagrams & Graphs');
    if (!isViz) return null;
    try{ if (typeof unifiedActiveSection === 'function' && unifiedActiveSection() === 'diagrams') return null; }catch(e){}
    var t = String(userText || '').toLowerCase();
    var asked = /\b(charts?|graphs?|graphing|plots?|plotting|visuali[sz]\w*|diagrams?|infographics?|pie|donut|histograms?|scatter|flow\s?charts?|mind\s?maps?|maps?|trend\s?lines?|dashboards?)\b/.test(t);
    if (asked) return null;
    return "you didn't ask for a chart, so I'm staying in this panel. Say \"chart this\" or \"show it as a graph\" if you want me to build one.";
  }

  // demoReply(): fallback voice used only when KADESSA_API is off or the Worker
  // is unreachable. Grounded in the SAME getKadessaContext() the real API call
  // uses -- weaves in actual row counts, page numbers, field counts, chart
  // types -- instead of a fixed script that would say the same thing no
  // matter what the user is actually looking at.
  function demoReply(userText, ctx){
    const t = userText.toLowerCase();

    if(t.includes('redact') || t.includes('pii') || t.includes('sensitive')){
      return "Once connected, I'll scan the doc and redact anything sensitive, quick and quiet. Right now I'm just running in demo mode, no live scan yet.";
    }
    if((t.includes('awkward') || t.includes('chart') || t.includes('diagram') || t.includes('shape')) && ctx && ctx.activePanel === 'Diagrams & Graphs'){
      return "Looking at your " + ctx.chartType + " chart with " + (ctx.rowCount != null ? ctx.rowCount : ctx.series.length) + (ctx.rowCount != null ? " rows" : " series") + " -- once I'm fully wired in I can tell you exactly what's off (spacing, overlap, sizing) and offer a fix. Demo mode can flag it but can't push the change yet.";
    }
    if(t.includes('awkward') || t.includes('chart') || t.includes('diagram') || t.includes('shape')){
      return "Noted. Once I'm wired into the diagram data, I can tell you exactly what's off, spacing, overlap, sizing, and offer a fix. Demo mode can't see your canvas yet though.";
    }
    if(t.includes('letterhead') || t.includes('refine') || t.includes('report')){
      return "That's the Refine Report job, tidy the draft, drop it into your letterhead. I'll do that for real once my API connection is live.";
    }
    if(t.includes('mess') && ctx && ctx.activePanel === 'Data Arrangement'){
      return "Your table has " + ctx.totalRowCount + " rows and " + ctx.emptyCellsInSample + " empty cell" + (ctx.emptyCellsInSample === 1 ? '' : 's') + " in the first " + ctx.sampleRows.length + " I can see -- once I'm connected I'll clean those up for real.";
    }
    if(t.includes('mess') && ctx && ctx.activePanel === 'Make Forms'){
      return "\"" + (ctx.formTitle || 'This form') + "\" has " + ctx.fieldCount + " field" + (ctx.fieldCount === 1 ? '' : 's') + " right now -- once I'm connected I'll flag anything missing or malformed.";
    }
    if(t.includes('mess') || t.includes('form')){
      return "I'll flag anything missing or malformed in the data once I'm connected. For now I'm just a placeholder voice, no real check running yet.";
    }
    if(ctx && ctx.activePanel === 'PDF Editor'){
      return "I can see you're on page " + ctx.activePageNumber + " of " + ctx.totalPages + " -- once I'm connected I can act on it directly instead of just talking. Demo mode for now.";
    }
    return "I hear you. I'm running in demo mode right now, so I'm just showing you how I'll sound, not doing real work yet. Add your API connection when you're ready and I'll actually get to it.";
  }

  // Backstop for the "never use em dashes" voice rule. Models reach for
  // em dashes out of habit even when told not to, so this cleans up
  // whatever slips through rather than relying on the prompt alone.
  // "—" (real em dash) and "--" (typed stand-in) both get replaced with
  // a period + space when they're acting as a sentence break, since that
  // reads closest to how the line would've been said in her voice.
  function sarvarcKadessaStripEmDash(text){
    if (!text) return text;
    return String(text)
      .replace(/^[ \t]*\*[ \t]+/gm, '- ')
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?=[^*\w]|$)/g, '$1$2')
      .replace(/\*{2,}/g, '')
      .replace(/\s*—\s*/g, '. ')
      .replace(/\s+--\s+/g, '. ')
      .replace(/\.\s*\./g, '.')
      .trim();
  }

  // Kadessa's vision: only these two panels get screenshotted, since these
  // are the ones where seeing the actual page/chart matters (business
  // docs and design), not the data-only panels. containerId points at
  // the element that holds the real rendered content (canvas + any
  // overlays drawn on top of it), so what she sees matches what the user
  // sees, not just the raw canvas pixels underneath annotations.
  // Shared debug popup: opens a new tab showing exactly what image (if
  // any) Kadessa received, so you can check with your own eyes whether the
  // capture is right. Turn on from the console with
  // KADESSA_VISION_DEBUG = true.
  function kadessaVisionDebugPopup(label, dataUrl){
    if (!window.KADESSA_VISION_DEBUG) return;
    const win = window.open();
    if (win) {
      win.document.write(
        '<title>Kadessa vision debug — ' + label + '</title>' +
        '<body style="margin:0;background:#222"><img src="' + dataUrl + '" style="max-width:100%;display:block;margin:auto"></body>'
      );
    }
  }

  async function captureVisionSnapshot(context){
    if (!context) return null;

    // Diagrams & Graphs: read the chart canvas directly instead of
    // html2canvas-ing the container. dgCanvasHolder has two stacked
    // canvases (#dgCanvas for 2D, #dgCanvas3D for WebGL/3D mode), and
    // html2canvas chokes on that combo -- it throws partway through, the
    // try/catch below swallows it, and captureVisionSnapshot silently
    // returned null every time, which is why Kadessa kept saying she had no
    // image. dgGetExportCanvas() already solves this correctly (it's the
    // same function the PNG/JPEG/PDF export buttons use): it forces a
    // fresh WebGL frame and grabs #dgCanvas3D when a 3D chart is active,
    // or composites #dgCanvas plus any placed text overlays onto a clean
    // offscreen canvas otherwise. Reading straight off that instead of
    // screenshotting the DOM sidesteps the whole html2canvas/WebGL issue.
    if (context.activePanel === 'Diagrams & Graphs'){
      try{
        if (typeof dgGetExportCanvas !== 'function') return null;
        const canvas = dgGetExportCanvas();
        if (!canvas) return null;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        kadessaVisionDebugPopup('Diagrams & Graphs', dataUrl);
        return dataUrl;
      } catch(e){
        console.warn('Kadessa vision snapshot failed (Diagrams & Graphs):', e);
        return null;
      }
    }

    // PDF Editor: unchanged -- this path was already working correctly.
    if (context.activePanel === 'PDF Editor'){
      const el = document.getElementById('pdfedCanvasWrap');
      if (!el || el.offsetParent === null) return null; // not currently visible

      try{
        const canvas = await html2canvas(el, { backgroundColor: null, scale: 1, useCORS: true });
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7); // compressed base64, keeps payload small
        kadessaVisionDebugPopup('PDF Editor', dataUrl);
        return dataUrl;
      } catch(e){
        console.warn('Kadessa vision snapshot failed (PDF Editor):', e);
        return null;
      }
    }

    return null; // not a vision-enabled panel, skip entirely
  }

  async function callRealKadessaAPI(messages, context){
    // Grab the user's current Supabase login token so the Worker can verify
    // who's asking (never trust a client-supplied user id).
    let accessToken = '';
    try{
      const { data: { session } } = await sarvarcSupabase.auth.getSession();
      accessToken = session ? session.access_token : '';
    } catch(e){ /* not signed in, or Supabase not ready yet */ }

    // Only fires for Diagrams & Graphs / PDF Editor; null everywhere else.
    const snapshot = await captureVisionSnapshot(context);

    const response = await fetch(KADESSA_API.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessToken
      },
      // FIX: SYSTEM_PROMPT no longer lives in this file or gets sent
      // here. Kadessa's personality and instructions now live only inside
      // the kadessa-backend Worker, so they never reach the browser at all
      // (not in View Source, not in this request payload).
      body: JSON.stringify({ messages: messages, context: context, image: snapshot })
    });
    const data = await response.json();
    // actions: prefer the new multi-action array; fall back to wrapping
    // the legacy single `action` field so this still works against an
    // older Worker deploy that hasn't been updated yet.
    const actions = Array.isArray(data.actions) ? data.actions : (data.action ? [data.action] : []);
    return {
      reply: data.reply || "Sorry, I didn't catch that -- mind trying again?",
      actions: actions
    };
  }

  // Dedicated one-off vision-OCR request, kept entirely separate from the
  // normal chat turn (callRealKadessaAPI above). Used only by
  // pdfed_vision_reread_page, itself only reachable after a local OCR read
  // already came back uncertain -- so this is never the default path, only
  // the deliberate paid fallback. Sends the ACTUAL page image (passed in by
  // the caller, already captured by pdfedReadPageForKadessa) rather than the
  // ambient low-res screenshot captureVisionSnapshot attaches to ordinary
  // turns, plus the prior local-OCR text as a rough starting point the model
  // can cross-check against instead of transcribing fully blind, which tends
  // to help on partially legible scans. No `messages`/`context`/tools here --
  // this isn't a conversational turn, it's a single transcription request,
  // so the Worker should route it straight to GPT-5.6 Luna's vision input
  // with an instruction to transcribe exactly (no summarizing, no
  // paraphrasing) and hand the transcription straight back as plain text.
  async function callKadessaVisionOcr(dataUrl, priorOcrText){
    let accessToken = '';
    try{
      const { data: { session } } = await sarvarcSupabase.auth.getSession();
      accessToken = session ? session.access_token : '';
    } catch(e){ /* not signed in, or Supabase not ready yet */ }

    const response = await fetch(KADESSA_API.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessToken
      },
      body: JSON.stringify({
        mode: 'vision_ocr',
        image: dataUrl,
        priorOcrText: priorOcrText || ''
      })
    });
    const data = await response.json();
    return data.text || '';
  }

  // Workstyle: the reference (its slots with their sample words) and the person's own
  // content go to the Worker's dedicated "workstyle_fill" mode, which answers with the
  // words for every slot (see js/63-workstyle-fill.js). Exposed on window because this
  // file is one private scope. Throws an Error; e.limit is true when today's cap is used up.
  async function callKadessaWorkstyleFill(blueprint, content){
    let accessToken = '';
    try{
      const { data: { session } } = await sarvarcSupabase.auth.getSession();
      accessToken = session ? session.access_token : '';
    } catch(e){ /* not signed in, or Supabase not ready yet */ }
    if (!accessToken){ throw new Error('you are not signed in'); }

    const response = await fetch(KADESSA_API.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + accessToken
      },
      body: JSON.stringify({ mode: 'workstyle_fill', blueprint: blueprint, content: content })
    });
    let data = {};
    try{ data = await response.json(); } catch(e){ /* not JSON */ }
    if (data && data.limitReached){
      const err = new Error(data.error || 'you have used all of today\'s messages with Kadessa');
      err.limit = true;
      throw err;
    }
    if (!response.ok || !data || data.error){
      throw new Error((data && data.error) ? String(data.error).replace(/[.]$/, '') : 'the engine answered with an error');
    }
    return { fills: Array.isArray(data.fills) ? data.fills : [], note: data.note || '' };
  }
  // v66 WORKSTYLE VISION: one picture of a flattened page (plus rough OCR hints) goes to the Worker's "workstyle_vision" mode,
  // which answers with every line of text, its look, and the boxes, rules and picture spots (fractions of the picture).
  // Throws an Error; e.limit is true when today's cap is used up. Used by js/71-workstyle-vision.js, which falls back to
  // the local reading when this throws.
  async function callKadessaWorkstyleVision(imageDataUrl, hints){
    let accessToken = '';
    try{
      const { data: { session } } = await sarvarcSupabase.auth.getSession();
      accessToken = session ? session.access_token : '';
    } catch(e){ /* not signed in, or Supabase not ready yet */ }
    if (!accessToken){ throw new Error('you are not signed in'); }
    const response = await fetch(KADESSA_API.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + accessToken },
      body: JSON.stringify({ mode: 'workstyle_vision', image: imageDataUrl, hints: hints || [] })
    });
    let data = {};
    try{ data = await response.json(); } catch(e){ /* not JSON */ }
    if (data && data.limitReached){
      const err = new Error(data.error || 'you have used all of today\'s messages with Kadessa');
      err.limit = true;
      throw err;
    }
    if (!response.ok || !data || data.error || !data.vision){
      throw new Error((data && data.error) ? String(data.error).replace(/[.]$/, '') : 'the engine answered with an error');
    }
    return data.vision;
  }
  window.kadessaWorkstyleFillCall = callKadessaWorkstyleFill;
  window.kadessaWorkstyleVisionCall = callKadessaWorkstyleVision;
  window.kadessaVisionOcrCall = callKadessaVisionOcr;   // used by js/64-workstyle-readers.js for flattened files

  // -----------------------------------------------------------------
  // EYES-ON-IT BACKGROUND WATCHER
  // -----------------------------------------------------------------
  // The Worker already ships a full "eyes" mode (mode: 'eyes') that
  // fingerprints each current layout issue and only tells us about one
  // once it's persisted across several checks -- and SYSTEM_PROMPT above
  // spends a whole paragraph telling Kadessa how to speak once that happens.
  // But nothing ever actually CALLED that endpoint: without this, Kadessa
  // could only ever mention layoutIssues passively, on a turn the person
  // started themselves. This loop is what makes the unprompted "got eyes
  // on it" behavior real.
  //
  // Runs on a plain timer rather than hooking every one of PDF Editor's
  // many edit call sites -- the Worker's own KV counter is what enforces
  // "persisted across several checks", so evenly spaced polling satisfies
  // that contract exactly as well as an edit-by-edit hook would, without
  // touching dozens of unrelated functions. Scoped to PDF Editor client-
  // side too (not just relying on the Worker's own no-op for other
  // panels) so a tick outside that panel never even makes a network call.
  const KADESSA_EYES_INTERVAL_MS = 6000;
  const KADESSA_EYES_SCOPE_ID = (function(){
    try { return crypto.randomUUID(); } catch(e){ return 'sc_' + Date.now() + '_' + Math.random().toString(36).slice(2); }
  })();
  let kadessaEyesBusy = false;
  // Held here instead of shown immediately when the panel is closed --
  // flushed into the thread (and the badge cleared) the moment the person
  // opens Kadessa, so a background flag is deferred, never lost.
  let kadessaEyesPendingProactive = [];

  function kadessaEyesShowBadge(show){
    launcher.classList.toggle('kadessa-has-proactive', !!show);
  }

  async function kadessaEyesTick(){
    if (kadessaEyesBusy) return; // never overlap with a check already in flight
    if (document.hidden) return; // don't spend calls on a backgrounded tab
    if (!KADESSA_API.enabled) return; // demo mode has no Worker to ask
    if (launcher.style.display === 'none') return; // not signed in

    const ctx = getKadessaContext();
    if (!ctx || ctx.activePanel !== 'PDF Editor') return; // the only panel with real layoutIssues today
    if (!Array.isArray(ctx.layoutIssues)) return;

    kadessaEyesBusy = true;
    try{
      let accessToken = '';
      try{
        const { data: { session } } = await sarvarcSupabase.auth.getSession();
        accessToken = session ? session.access_token : '';
      } catch(e){ /* not signed in / Supabase not ready */ }
      if (!accessToken) return;

      const response = await fetch(KADESSA_API.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + accessToken },
        body: JSON.stringify({ mode: 'eyes', scopeId: KADESSA_EYES_SCOPE_ID, context: ctx })
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!data || !data.proactive) return;

      const text = sarvarcKadessaStripEmDash(data.proactive);
      // This wasn't a real conversational turn, so it's kept out of
      // `history` (the OpenAI-facing transcript) -- but it still needs to
      // be visible: shown right away if the panel's already open, held
      // and badged if it's closed.
      if (panel.classList.contains('open')){
        addMsg('kadessa', text);
      } else {
        kadessaEyesPendingProactive.push(text);
        kadessaEyesShowBadge(true);
      }
    } catch(e){
      // Silent -- a background watcher's network hiccup shouldn't ever
      // interrupt the person's actual work with a visible error.
    } finally {
      kadessaEyesBusy = false;
    }
  }

  setInterval(kadessaEyesTick, KADESSA_EYES_INTERVAL_MS);

  // Builds the lightweight, LLM-facing summary of the WHOLE batch that's
  // staged -- never the raw dataUrl (that would blow up the request size
  // for no reason the model needs), just enough for Kadessa to reason about
  // and act on each piece: for a logo, its name and the accent color
  // already extracted from it; for data, the same dataset-summary shape
  // Data Arrangement's own context uses, so Kadessa treats an attached file
  // the same way she'd treat a table pasted in by hand. Returns an ARRAY
  // (one entry per staged file, plus one entry per sheet for a multi-sheet
  // workbook) so a "logo + excel + Word doc" drop reads to Kadessa as one
  // batch she can act on together, not three separate one-file turns.
  function kadessaAttachmentContextSummary(){
    if (!kadessaPendingAttachments.length) return null;
    const out = [];
    let remaining = KADESSA_TURN_MAX_CHARS; // shared text budget across every file this turn
    kadessaPendingAttachments.forEach(function(a){
      if (a.kind === 'logo'){
        out.push({
          kind: 'logo',
          name: a.name,
          accentColor: pdfedRefineState.logoAccent || null
        });
        return;
      }
      // sampleRows carries the actual cell content (up to 15 rows), not just
      // a count -- mirrors the shape getKadessaContext() already sends when the
      // person is just browsing Data Arrangement (see the 'dataarrange'
      // branch above). Without this, an attached Word/Excel file only ever
      // told Kadessa a row count and header list -- she never saw a single word
      // or number that was actually in the file, so she couldn't reason
      // about the content itself (only its shape). This is what lets her
      // genuinely read a report's paragraphs or a spreadsheet's figures the
      // moment they're attached, the same way she reads a table someone
      // pastes into Data Arrangement by hand.
      // File-level fields (the file's real text) ride on the FIRST entry for
      // that file only, so a multi-sheet workbook does not repeat its text
      // once per sheet. The Worker lifts fileContent out into its own
      // delimited block for the model.
      let content = a.fileContent || '';
      let cut = !!a.contentTruncated;
      if (content){
        const allowed = Math.max(2000, remaining);
        if (content.length > allowed){ content = content.slice(0, allowed); cut = true; }
        remaining -= content.length;
      }
      const fileFields = {
        fileType: a.fileType || null,
        fileContent: content || undefined,
        contentTruncated: content ? cut : undefined,
        charCount: a.charCount || undefined,
        fileStats: a.fileStats || undefined,
        readNote: a.readNote || undefined
      };
      const datasets = a.datasets || [];
      if (!datasets.length){
        out.push(Object.assign({ kind: 'data', name: a.name }, fileFields));
        return;
      }
      datasets.forEach(function(ds, i){
        out.push(Object.assign({
          kind: 'data',
          name: a.name,
          datasetName: ds.name,
          headers: ds.headers || [],
          rowCount: (ds.rows || []).length,
          // When the full text is attached, 5 sample rows are enough to
          // keep the dataset name/shape; the text carries the content.
          sampleRows: (ds.rows || []).slice(0, content ? 5 : 15)
        }, i === 0 ? fileFields : { fileType: a.fileType || null }));
      });
    });
    return out;
  }

  // One-time consent: Kadessa sends the user's messages, the data they are
  // working on, and screenshots to our AI provider. Ask once before the
  // first message ever leaves the browser (Privacy Policy section 4.6).
  function kadessaHasConsent(){
    try { return localStorage.getItem('sarvarcKadessaConsent') === '1'; } catch(err){ return true; }
  }
  function kadessaAskConsent(onAccept){
    if (document.getElementById('kadessaConsentOverlay')) return;
    const ov = document.createElement('div');
    ov.id = 'kadessaConsentOverlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;';
    ov.innerHTML =
      '<div style="background:var(--bg2,#0F1628);border:1px solid var(--border2,rgba(43,110,245,0.24));border-radius:16px;padding:24px;max-width:400px;width:100%;color:var(--text,#E8EDF8);font-family:inherit;">' +
        '<h3 style="font-size:16px;font-weight:700;margin:0 0 10px;">Before you chat with Kadessa</h3>' +
        '<p style="font-size:13px;line-height:1.6;color:var(--text2,#8B9CC0);margin:0 0 10px;">Kadessa is an AI assistant. To reply, it sends your messages, the data you are working on (such as column headers and sample rows), and screenshots of your chart or page to our AI provider.</p>' +
        '<p style="font-size:13px;line-height:1.6;color:var(--text2,#8B9CC0);margin:0 0 10px;">Do not share anything you are not allowed to share, and avoid highly sensitive data like ID numbers or card numbers. AI can make mistakes, so check its work.</p>' +
        '<p style="font-size:12px;line-height:1.6;color:var(--text3,#8896B0);margin:0 0 16px;">Read our <a href="https://sarvarc.com/privacy" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">Privacy Policy</a> and <a href="https://sarvarc.com/terms" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">Terms</a>.</p>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;">' +
          '<button type="button" id="kadessaConsentNo" style="padding:9px 16px;border-radius:8px;border:1px solid var(--border2,rgba(43,110,245,0.24));background:transparent;color:var(--text2,#8B9CC0);font-size:13px;cursor:pointer;">Not now</button>' +
          '<button type="button" id="kadessaConsentYes" style="padding:9px 18px;border-radius:8px;border:none;background:var(--blue,#1A4FD8);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">I understand, continue</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.querySelector('#kadessaConsentNo').onclick = function(){ ov.remove(); };
    ov.querySelector('#kadessaConsentYes').onclick = function(){
      try { localStorage.setItem('sarvarcKadessaConsent', '1'); } catch(err){}
      ov.remove();
      onAccept();
    };
  }

  form.addEventListener('submit', async function(e){
    e.preventDefault();
    // A bare "hi" on the empty editor is answered in the app with the start options (js/112).
    const opener = input.value.trim();
    if (!sendBtn.disabled && !kadessaPendingAttachments.length && window.SarvarcStarter && window.SarvarcStarter.run(opener, addMsg, history, thread)){ input.value = ''; return; }
    if (!kadessaHasConsent()){
      kadessaAskConsent(function(){ form.requestSubmit(); });
      return;
    }
    let text = input.value.trim();
    if(!text && !kadessaPendingAttachments.length) return;
    if(!text && kadessaPendingAttachments.length){
      // No caption typed -- synthesize a sensible default so the turn
      // still reads naturally in the thread instead of sending nothing.
      // A single file gets its old, specific phrasing; a batch (the "here's
      // everything, you handle it" case this exists for) names every piece
      // so it's obvious in the thread what actually traveled with the turn.
      // Only a logo + content batch is a clear "build the finished report"
      // ask. A lone Word/Excel file (or several content files with no
      // logo) says nothing about intent, so it gets a neutral caption and
      // Kadessa reads the file and works out (or asks) what it is for.
      const hasLogo = kadessaPendingAttachments.some(function(a){ return a.kind === 'logo'; });
      const hasData = kadessaPendingAttachments.some(function(a){ return a.kind === 'data'; });
      const names = kadessaPendingAttachments.map(function(a){ return a.name; }).join(', ');
      if (kadessaPendingAttachments.length === 1){
        text = hasLogo ? "Here's our logo, use it." : "Here's " + names + ".";
      } else if (hasLogo && hasData){
        text = "Here's " + names + ". Put together the finished report.";
      } else {
        text = "Here are " + names + ".";
      }
    }

    // Snapshot now -- kadessaClearAttachments() (in `finally` below) wipes
    // kadessaPendingAttachments once the turn is sent, but the bubble in the
    // thread needs to go on showing exactly what traveled with it.
    const sentAttachments = kadessaPendingAttachments.slice();
    addMsg('user', text, sentAttachments);
    history.push({ role: 'user', content: text });
    input.value = '';
    sendBtn.disabled = true;

    // Pull real workspace state ONCE per turn so the thinking indicator,
    // the live API call, and the demo fallback all reason about the exact
    // same snapshot of reality instead of drifting out of sync with each other.
    const attachmentSummary = kadessaAttachmentContextSummary();
    // Files from EARLIER turns (not re-attached now) stay available, so a
    // follow-up like "now turn that into slides" still has the document.
    const recentFilesCtx = kadessaRecentFilesContext(sentAttachments.map(function(a){ return a.name; }));
    let ctx = kadessaDecorateContext(getKadessaContext(), attachmentSummary, recentFilesCtx);
    kadessaRememberAttachments(sentAttachments);
    const thinking = addThinkingMsg(ctx);
    kadessaSetStatus('Thinking', 'thinking');

    try{
      let reply, actions = [];
      if(KADESSA_API.enabled){
        const result = await callRealKadessaAPI(history, ctx);
        reply = result.reply;
        actions = result.actions;
      } else {
        await new Promise(function(r){ setTimeout(r, 500); });
        reply = demoReply(text, ctx);
      }
      reply = sarvarcKadessaStripEmDash(reply);
      resolveThinkingMsg(thinking, reply);
      kadessaSetStatus('Ready', 'idle');
      history.push({ role: 'assistant', content: reply });
      // Run every action the model asked for, in order (e.g. set X-axis,
      // then Y-axis, then chart type all in one turn) rather than only
      // the first -- a single request can legitimately need several
      // small, sequential state changes to finish. The acting indicator
      // (sharp scan ring + snap on the launcher, badge in the header)
      // covers exactly this span -- it's off the rest of the time,
      // including while she's just talking.
      // Runs a batch of actions in order. Returns true if one of them was a
      // successful panel switch, so the caller knows Kadessa is now standing in
      // a different panel with a different set of tools.
      async function kadessaRunActionBatch(list, userText){
        let switched = false;
        if (!list || !list.length) return switched;
        kadessaSetActing(true);
        try{
          let actsBox = null;
          const kfxFast = list.length > 3;
          for (const action of list){
            kadessaPulseActing();
            // Suggestions are not a change to the workspace, so they get the cards (js/112), not a "done" action card.
            if (action && action.type === 'suggest_modules'){ const sm = await kadessaExecuteAction(action); if (sm) addMsg('kadessa', sarvarcKadessaStripEmDash(sm)); continue; }
            const kfxAreaBefore = kfxAreaInfo().area;
            const card = kadessaActCardStart(action, actsBox);
            actsBox = card.box;
            kfxAddWhere(card, action);
            const undoBefore = { top: kadessaLogTop(), clock: kadessaClockNow() };
            kadessaLastCancelled = false;
            const mismatch = kadessa_tableFormMismatch(action && action.type, userText) || kadessa_tabMismatch(action, userText) || kadessa_vizWithoutAsk(action, userText);
            const problem = mismatch || await kfxRun(action, function(){ return kadessaExecuteAction(action); }, kfxFast);
            const failed = !!mismatch || (typeof problem === 'string' && /^Couldn't complete that/.test(problem));
            kadessaActCardFinish(card, failed ? 'fail' : (kadessaLastCancelled ? 'skip' : 'done'), (failed || kadessaLastCancelled) ? null : kadessaUndoSnapshot(undoBefore));
            if (problem) addMsg('kadessa', sarvarcKadessaStripEmDash(problem));
            else if (action && action.type === 'navigate_to_panel') switched = true;
            try{
              kadessaUpdateScope();
              const kfxAreaAfter = kfxAreaInfo().area;
              if (kfxAreaAfter !== kfxAreaBefore && !failed && !kadessaLastCancelled){ kfxAddDivider('Now working in ' + kfxAreaAfter); actsBox = null; }
            }catch(e){}
          }
        } finally {
          kadessaSetActing(false);
          setTimeout(kfxClearAll, 1600);
        }
        return switched;
      }

      let kadessaSwitched = await kadessaRunActionBatch(actions, text);

      // FIX (smarter asks): the Worker only hands Kadessa the tools for the panel
      // you're standing in, so before this she could switch panels and then
      // STOP, leaving the real request undone. Now, after a panel switch, she
      // is automatically asked to carry on with the original request from the
      // new panel, where her tools now exist. Capped at 2 hops so it can never
      // loop. Wrapped in its own try/catch so a hiccup here never overwrites
      // the reply that already showed.
      try{
        let hops = 0;
        while (kadessaSwitched && hops < 2){
          hops++;
          kadessaSwitched = false;
          await new Promise(function(r){ setTimeout(r, 700); }); // let the new panel finish drawing
          const ctx2 = kadessaDecorateContext(getKadessaContext(), attachmentSummary, recentFilesCtx);
          const followUp = { role: 'user', content: "(automatic follow-up) You just switched me to a new panel. Now finish my original request here using the tools you have in this panel. Do not switch panels again unless it is truly needed. If part of it truly cannot be done, do the closest useful thing and say what is left for me to do by hand." };
          const res2 = await callRealKadessaAPI(history.concat([followUp]), ctx2);
          const reply2 = sarvarcKadessaStripEmDash(res2.reply || '');
          if (reply2){ addMsg('kadessa', reply2); history.push({ role: 'assistant', content: reply2 }); }
          kadessaSwitched = await kadessaRunActionBatch(res2.actions, text);
        }
      } catch(e2){
        console.warn('Kadessa auto-continue after panel switch failed', e2);
      }
    } catch(err){
      resolveThinkingMsg(thinking, "Couldn't reach the server just now. Mind trying again?");
    } finally {
      kadessaSetStatus('Ready', 'idle');
      sendBtn.disabled = false;
      input.focus();
      // One-shot: this batch traveled with this message only. Whatever it
      // did (logo set, data imported) already happened and stays; only the
      // "tell Kadessa about it" chips are cleared.
      kadessaClearAttachments();
    }
  });


  input.addEventListener('keydown', function(e){
    if(e.key === 'Enter' && !e.shiftKey){
      e.preventDefault();
      form.requestSubmit();
    }
  });

})();
