export const BOARD_CSS = `
.bt-jobs{display:grid;grid-template-columns:minmax(180px,240px) minmax(0,1fr);gap:22px;max-width:1120px;margin:auto;align-items:start}
.bt-jobs aside{display:grid;gap:4px;min-width:0}
.bt-jobs aside .bt-board-line{margin-bottom:10px}
.bt-jobs .bt-job-option{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:8px;color:var(--bb-ink);overflow-wrap:anywhere;text-align:left}
.bt-job-option[aria-pressed=true]{background:color-mix(in srgb,var(--bt-accent) 16%,transparent);color:var(--bb-blue)}
.bt-jobs .bt-job-option:hover,.bt-job-users span{background:var(--bb-fill)}
.bt-job-editor,.bt-job-field{display:flex;flex-direction:column;gap:14px}
.bt-job-editor small,.bt-job-option small{color:var(--bb-muted);font-size:12px}
.bt-skill-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(205px,100%),1fr));gap:6px;max-height:220px;overflow:auto}
.bt-skill-results .bt-board-btn{display:grid;text-align:left;justify-content:start;gap:2px;white-space:normal;overflow-wrap:anywhere;min-width:0}
.bt-job-field{gap:6px;min-width:0}
.bt-job-field .bt-input{font:inherit;line-height:1.65;box-sizing:border-box;width:100%;color:var(--bb-ink);background:var(--bb-fill);border:1px solid var(--bb-rule);border-radius:8px;padding:8px 12px}
.bt-job-field textarea.bt-input{resize:vertical;height:auto;min-height:68px}
.bt-job-field .bt-input:focus{border-color:var(--bb-blue)}
.bt-job-users,.bt-job-actions,.bt-job-apply{display:flex;align-items:center;flex-wrap:wrap;gap:8px;overflow-wrap:anywhere}
.bt-job-users span{padding:3px 8px;border-radius:6px}
.bt-job-defaults{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.bt-job-actions{border-top:1px solid var(--bb-rule);padding-top:14px}
.bt-job-actions span{margin-right:auto;color:var(--bb-blue)}
.bt-board .bt-jobs .bt-job-primary{background:var(--bt-accent);color:var(--bt-accent-ink)}
.bt-jobs button:disabled,.bt-job-apply button:disabled{opacity:.52;cursor:default}
.bt-job-editor summary,.bt-job-preview summary{cursor:pointer;color:var(--bt-accent)}
.bt-job-preview,.bt-job-apply{padding:10px 16px;font-size:13px}
.bt-job-apply small{width:100%;color:var(--bt-ink-2)}
.bt-board .bt-job-editor .bt-sel{min-width:0;max-width:100%;justify-content:space-between;padding:8px 12px;border:1px solid var(--bb-rule);border-radius:8px}
.bt-job-apply .bt-board-btn{font:inherit;color:var(--bt-accent);background:none;cursor:pointer;border:1px solid var(--bt-line);border-radius:6px;padding:5px 8px}
.bt-job-preview div,.bt-job-output{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7;max-height:280px;overflow:auto;margin-top:8px}
@container(max-width:740px){.bt-jobs,.bt-job-defaults{grid-template-columns:minmax(0,1fr)}.bt-jobs aside{display:flex;flex-wrap:wrap}.bt-jobs aside .bt-board-line{width:100%}}
.bt-native-team .bt-board-launch,.bt-native-settings .bt-board-launch{
  border:none;display:flex;align-items:center;gap:8px;padding:6px 5px;width:100%;background:none;
  color:inherit;border-radius:8px;font:inherit;font-weight:500;cursor:pointer
}
.bt-board-launch svg{width:17px;height:17px;color:var(--bt-accent)}
.bt-native-team .bt-board-launch:hover,.bt-native-settings .bt-board-launch:hover{background:color-mix(in srgb,currentColor 6%,transparent)}
.bt-board{
  --bb-ink:var(--dsw-alias-label-primary);--bb-muted:var(--dsw-alias-label-secondary);
  --bb-blue:color-mix(in srgb,var(--bt-accent) 70%,var(--bb-ink));--bb-rule:color-mix(in srgb,var(--bb-ink) 10%,transparent);
  --bb-fill:color-mix(in srgb,var(--bb-ink) 5%,transparent);
  color:var(--bb-ink);display:flex;flex:1;flex-direction:column;min-height:0;min-width:0;
  height:100%;width:100%;box-sizing:border-box;container-type:inline-size;font-size:13px;line-height:1.5;font-variant-numeric:tabular-nums
}
.bt-board :is(nav,header,.bt-board-body){padding-inline:clamp(14px,2.1cqw,38px)}
.bt-board header.bt-board-line{padding-block:21px 12px;padding-inline-end:52px;gap:12px}
.bt-board :is(button,input):not(:where(.bt-native-prefs *,.bt-switch)){display:inline-flex;align-items:center;gap:6px;cursor:pointer;background:none;border:none;padding:0;font:inherit;color:inherit;min-width:0}
.bt-board button:disabled{opacity:.55;cursor:default}
.bt-board button svg,.bt-board label svg,.bt-board p svg{width:16px;height:16px;flex:none}
.bt-board button:hover{color:var(--bb-blue)}
.bt-board strong{font-weight:700;color:var(--bb-ink);font-size:15px}
.bt-board small{display:block;font-size:12px;color:var(--bb-muted)}
.bt-board .bt-board-btn,.bt-board-toolbar label,.bt-board-filter{
  background:var(--bb-fill);border:1px solid var(--bb-rule);border-radius:8px;padding:6px 10px;min-height:32px;box-sizing:border-box
}
.bt-board-logo{display:grid;place-items:center;background:color-mix(in srgb,var(--bb-blue) 14%,transparent);color:var(--bb-blue);width:36px;height:36px;border-radius:10px}
.bt-board-logo svg{width:21px;height:21px}
.bt-native-detail .bt-cap-filter{gap:16px;flex-wrap:wrap}
.bt-native-detail .bt-cap-filter input[type=search]{flex:1;min-width:120px;background:var(--bt-main);border:1px solid var(--bt-line-2);border-radius:8px;color:inherit;padding:8px}
.bt-native-detail .bt-cap-filter label{display:flex;align-items:center;gap:6px}
.bt-board-identity{min-width:0;flex:1}
.bt-board-identity>*{display:block}
.bt-board nav{display:flex;gap:32px;border-bottom:1px solid var(--bb-rule);overflow:auto;flex:none}
.bt-board nav button{padding:10px 2px;flex:none;border-bottom:2px solid transparent;color:var(--bb-muted)}
.bt-board nav button[aria-current]{border-color:var(--bb-blue);font-weight:600;color:var(--bb-ink)}
.bt-board-body{overflow:auto;flex:1;padding-block:20px 32px;scrollbar-width:thin}
.bt-board .bt-board-member-info{display:flex;flex-direction:column;gap:7px;width:100%;align-items:stretch;text-align:start}
.bt-board-member-info:hover :is(.bt-board-line,.bt-board-rule){color:var(--bb-blue)}
.bt-board-members:has(>.bt-board-person:only-of-type+.bt-board-add){grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}
.bt-board-grid,.bt-board-members,.bt-board-tools{display:grid;gap:14px;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}
.bt-board-members{grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));margin-bottom:22px}
.bt-board-box,.bt-board-add{background:var(--bb-fill);border:1px solid var(--bb-rule);border-radius:12px;padding:16px 18px;min-width:0}
.bt-board-line,.bt-board-rule,.bt-board-legend,.bt-board p{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;color:var(--bb-muted)}
.bt-board-rule{border-top:1px solid var(--bb-rule);margin-top:12px;padding-top:12px}
.bt-board-box p{justify-content:center;padding:20px 0}
.bt-board-line>span:last-child,.bt-board-rule>span,.bt-board-identity>*,
.bt-board-tools span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-board-rule>span:last-child,.bt-board-person .bt-board-line>span:last-child{max-width:70%}
.bt-board-person :is(.bt-board-line,.bt-board-rule)>span:last-child:not(.bt-board-tag){color:var(--bb-ink)}
.bt-board .bt-board-more{color:var(--bb-blue);font-size:12px}
.bt-board .bt-board-more:hover{text-decoration:underline}
.bt-board .bt-board-person .bt-board-rule button:first-child{color:var(--bb-muted)}
.bt-board [data-tone=idle]{--tone:var(--bb-muted)}
.bt-board [data-tone=green]{--tone:var(--bt-green)}
.bt-board [data-tone=blue]{--tone:var(--bb-blue)}
.bt-board [data-tone=orange]{--tone:var(--bt-warn)}
.bt-board-tag{font-size:12px;border-radius:6px;padding:2px 7px;background:color-mix(in srgb,var(--tone) 13%,transparent);color:color-mix(in srgb,var(--tone) 68%,var(--bb-ink))}
.bt-board-overview{display:flex;flex-direction:column;justify-content:space-between;gap:18px}
.bt-board-track{display:flex;height:9px;overflow:hidden;border-radius:4px;background:var(--bb-rule)}
.bt-board-track i,.bt-board-legend span:before{background:var(--tone)}
.bt-board-legend{justify-content:flex-start;gap:clamp(12px,3cqw,46px);flex-wrap:wrap}
.bt-board-legend span{display:flex;gap:7px;align-items:center}
.bt-board-legend span:before{content:"";width:7px;height:7px;border-radius:50%}
.bt-board-legend b,.bt-board-week b{font-size:19px;color:var(--bb-ink);font-weight:600}
.bt-board-week b{font-size:25px}
.bt-board-week>.bt-board-line+.bt-board-line{margin-top:11px}
.bt-board-bars{align-self:flex-end;display:flex;gap:5px;width:55%;font-size:10px;text-align:center}
.bt-board-bars div{display:flex;flex-direction:column;justify-content:end;gap:4px;align-items:center;flex:1}
.bt-board-bars i{background:var(--bb-blue);opacity:.55;border-radius:4px 4px 0 0;width:min(14px,100%)}
.bt-board-bars div:last-child i{opacity:1}
.bt-board-toolbar{justify-content:flex-start;margin:22px 0 12px;flex-wrap:wrap}
.bt-board-toolbar label{display:flex;align-items:center;gap:6px;margin-left:auto}
.bt-board-toolbar label:focus-within{border-color:var(--bb-blue)}
.bt-board-toolbar input{cursor:text;outline:none;width:145px}
.bt-board-filter{display:flex;padding:2px;margin-left:4px}
.bt-board-filter button{padding:3px 11px;border-radius:6px;font-size:12px}
.bt-board-filter button[aria-pressed=true]{background:var(--bb-rule);color:var(--bb-ink);font-weight:500}
.bt-board-add{display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:6px;border-style:dashed;background:none;color:var(--bb-muted)}
.bt-board-add button{justify-content:center;padding:10px;border-radius:8px}
.bt-board-add button:hover,.bt-board-tools button:hover{background:var(--bb-fill)}
.bt-board-tools{grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:9px;margin-top:14px}
.bt-board-tools button{padding:11px 10px;gap:9px;border:1px solid var(--bb-rule);border-radius:8px}
.bt-board-tools button svg:first-child{color:var(--bb-blue);width:19px;height:19px}
.bt-board-tools button svg:last-child{color:var(--bb-muted);margin-left:auto}
.bt-board .bt-native-settings h3:first-child{margin-top:0}
@container (max-width:740px){
  .bt-board-grid,.bt-board-members:has(>.bt-board-person:only-of-type+.bt-board-add){grid-template-columns:1fr}
  .bt-board nav{gap:18px}
  .bt-board-toolbar label{margin-left:0}
}
`

export const MEMORY_CSS = `
.bt-mem-hub{max-width:1120px;margin:0 auto;--mem-tint:color-mix(in srgb,var(--bt-accent) 14%,transparent)}
.bt-mem-bar,.bt-mem-heading,.bt-mem-tabs,.bt-mem-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bt-mem-bar{justify-content:space-between;gap:14px;margin:0 auto 22px;max-width:1080px}
.bt-mem-bar .bt-mem-mode{font-size:12px;color:var(--bb-muted)}
.bt-mem-tabs{gap:4px;padding:4px;background:var(--bb-fill);border-radius:12px}
.bt-board .bt-mem-tabs button{padding:7px 12px;color:var(--bb-muted);border-radius:8px}
.bt-board .bt-mem-tabs button[aria-pressed=true]{color:var(--bb-ink);background:var(--mem-tint);font-weight:600}
.bt-mem-tabs [aria-pressed=true] svg{color:var(--bb-blue)}
.bt-mem-heading strong{font-size:19px}
.bt-mem-heading span{font-weight:600;color:var(--bb-blue);background:var(--mem-tint);border-radius:6px;padding:1px 7px}
.bt-mem-caption{margin-top:-12px}
.bt-mem-layout{display:grid;grid-template-columns:minmax(180px,22%) minmax(0,1fr);gap:26px;align-items:start;margin-top:8px}
.bt-mem-index{position:sticky;top:0;display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
.bt-mem-search{position:relative;display:flex;align-items:center}
.bt-mem-search svg{position:absolute;left:11px;width:15px;height:15px;color:var(--bb-muted)}
.bt-mem-page .bt-mem-search input[type=search]{padding-inline-start:34px}
.bt-mem-owners{max-height:56vh;overflow:auto;scrollbar-width:thin}
.bt-board .bt-mem-owners button{justify-content:space-between;width:100%;padding:9px 12px;border-radius:8px;color:var(--bb-muted);margin-bottom:2px}
.bt-mem-owners button span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.bt-mem-owners button:hover,.bt-mem-note:hover{background:var(--bb-fill)}
.bt-board .bt-mem-owners button[aria-pressed=true]{background:var(--mem-tint);color:var(--bb-blue);font-weight:600}
.bt-mem-narrow{display:none}
.bt-mem-notes{border:1px solid var(--bb-rule);border-radius:12px;background:color-mix(in srgb,var(--bb-ink) 2%,transparent);overflow:hidden}
.bt-mem-empty,.bt-mem-notes>small{padding:54px 18px;text-align:center;color:var(--bb-muted)}
.bt-mem-empty svg{width:32px;height:32px;display:block;margin:0 auto 12px;color:var(--bb-blue)}
.bt-mem-note+.bt-mem-note{border-top:1px solid var(--bb-rule)}
.bt-mem-notes .bt-mem-note summary{list-style:none;padding:17px 21px;display:grid;gap:8px}
.bt-mem-meta{font-size:12px;color:var(--bb-muted);gap:6px 12px;overflow-wrap:anywhere}
.bt-mem-meta b{font-size:13px;color:var(--bb-blue)}
.bt-mem-meta time{margin-inline-start:auto}
.bt-mem-meta svg{width:14px;height:14px}
.bt-mem-note[open] .bt-mem-meta svg{transform:rotate(180deg)}
.bt-mem-text{font-size:15px;line-height:1.75;overflow-wrap:anywhere;user-select:text}
.bt-mem-note:not([open]) .bt-mem-text{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bt-mem-note[open]{background:var(--bb-fill);box-shadow:inset 3px 0 var(--bb-blue)}
.bt-mem-detail{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:0 21px 14px;overflow-wrap:anywhere}
.bt-mem-detail footer{margin:0 0 0 auto}
.bt-mem-trace{display:grid;justify-items:start;gap:4px}
.bt-mem-trace .bt-board-btn{color:var(--bb-blue);font-size:12px;background:none;border:0;padding:0;min-height:24px}
.bt-mem-profile label{display:grid;gap:8px;color:var(--bb-blue)}
.bt-mem-profile label textarea{color:var(--bb-ink)}
@container (max-width:760px){
.bt-mem-layout{grid-template-columns:minmax(0,1fr);gap:12px}
.bt-mem-index{grid-template-columns:1fr minmax(105px,36%);gap:8px;position:static}
.bt-mem-index .bt-mem-search{grid-column:1/-1}
.bt-mem-owners{display:none}
.bt-mem-narrow{display:grid;min-width:0}
.bt-mem-notes .bt-mem-note summary{padding:13px 14px}
.bt-mem-tabs{width:100%;display:grid;grid-template-columns:1fr 1fr}
.bt-mem-tabs button{justify-content:center}
}
.bt-mem-page{display:grid;gap:12px;max-width:1080px;margin-inline:auto;grid-template-columns:minmax(0,1fr)}
.bt-mem-page>small{line-height:1.7}
.bt-mem-page .bt-board-btn[aria-pressed=true],.bt-mem-page .bt-mem-primary{background:var(--bt-accent);color:var(--bt-accent-ink)}
.bt-mem-page input[type=search],.bt-mem-page textarea{background:var(--bb-fill);border:1px solid var(--bb-rule);border-radius:8px;padding:8px 12px;color:inherit;font:inherit;box-sizing:border-box;cursor:text;width:100%;min-width:0}
.bt-mem-page textarea{resize:vertical}
.bt-mem-tools{flex-wrap:wrap}
.bt-mem-tools input[type=search]{flex:1 1 180px;max-width:400px}
.bt-mem-page footer,.bt-mem-scopes{display:flex;flex-wrap:wrap;gap:8px;margin-block:8px}
.bt-mem-page footer{justify-content:flex-end}
.bt-mem-page fieldset{border:none;margin:0;padding:0;min-width:0}
.bt-mem-page .bt-sel{justify-content:space-between;background:var(--bt-card);color:var(--bb-ink);font:inherit;min-width:0;max-width:100%;padding:8px 12px;border:1px solid var(--bb-rule);border-radius:8px}
.bt-library-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,410px),1fr));gap:14px}
.bt-library-row{background:var(--bb-fill);border:1px solid var(--bb-rule);padding:18px 20px;border-radius:12px;min-width:0;display:flex;flex-direction:column;gap:10px;overflow-wrap:anywhere}
.bt-library-row>.bt-board-line small:first-child{color:var(--bb-blue);font-weight:600;font-size:13px}
.bt-library-row time{white-space:nowrap;font-size:12px}
.bt-library-content{white-space:pre-wrap;font-size:15px;line-height:1.8;flex:1}
.bt-library-row footer{margin:4px 0 0;border-top:1px solid var(--bb-rule);padding-top:12px}
.bt-mem-editor{display:grid;grid-column:1/-1;gap:14px;grid-template-columns:minmax(0,1fr)}
.bt-mem-editor textarea{display:block;width:100%;min-height:clamp(170px,26vh,350px);padding:15px 18px;font:inherit;font-size:16px;line-height:1.8;border-radius:8px}
.bt-mem-editor textarea:focus,.bt-mem-page input[type=search]:focus{outline:2px solid var(--bb-blue);outline-offset:1px}
.bt-mem-editor footer{align-items:center;margin:0}
.bt-mem-editor footer small{margin-inline-end:auto}
.bt-mem-mode,.bt-mem-destination{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bt-import-list{margin-block:14px;max-height:48vh;overflow:auto;padding:4px;display:grid;gap:12px}
.bt-import-list label{display:flex;align-items:center;gap:12px}
.bt-import-list textarea{min-height:96px;font-size:14px;padding:10px 12px;line-height:1.65}
.bt-import-list input{accent-color:var(--bt-accent)}
.bt-review-deck{overflow:hidden}
.bt-deck-stage{padding:22px 4px 12px;--choice:var(--bb-ink)}
.bt-deck-stack{position:relative;isolation:isolate;max-width:490px;margin:auto}
.bt-deck-stack[data-more]::before,.bt-deck-stack[data-more]::after{content:"";position:absolute;inset:10px 14px -9px;border:1px solid var(--bb-rule);border-radius:20px;background:var(--bt-card);z-index:-1}
.bt-deck-stack[data-more]::before{inset:16px 28px -17px;z-index:-2;opacity:.6}
.bt-deck-stack article{position:relative;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;gap:28px;min-height:clamp(235px,31vh,310px);padding:24px;overflow-wrap:anywhere;border-radius:20px;--tint:var(--bb-blue);background:linear-gradient(145deg,color-mix(in srgb,var(--tint) 11%,transparent),transparent 70%),var(--bt-card);border:1px solid color-mix(in srgb,var(--tint) 28%,var(--bb-rule));touch-action:pan-y;user-select:none;cursor:grab}
.bt-deck-stack article:active{cursor:grabbing}
.bt-deck-stack .bt-board-line>span{display:flex;align-items:center;gap:7px;color:var(--bb-blue);font-weight:600}
.bt-deck-stack svg{width:18px;height:18px;flex:none}
.bt-deck-stack .bt-board-line small{flex:none}
.bt-board .bt-deck-stack strong{text-align:center;white-space:pre-wrap;font-size:clamp(18px,2.6cqw,23px);line-height:1.6;font-weight:600}
.bt-board .bt-deck-stack strong[data-long]{font-size:16px;font-weight:500}
.bt-deck-stack article>small{text-align:center}
.bt-deck-stage [data-action=keep],.bt-deck-stack article[data-choice=keep]{--choice:color-mix(in srgb,var(--bt-green) 75%,var(--bt-ink))}
.bt-deck-stage [data-action=dismiss],.bt-deck-stack article[data-choice=dismiss]{--choice:color-mix(in srgb,var(--bt-ink-rose) 80%,var(--bt-ink))}
.bt-deck-stamp{display:none;position:absolute;top:14px;border:2px solid currentColor;padding:4px 12px;border-radius:8px;background:var(--bt-card);letter-spacing:2px;font-size:19px;color:var(--choice)}
.bt-deck-stack article:is([data-choice=keep],[data-choice=dismiss]){--tint:var(--choice);border-color:var(--choice)}
.bt-deck-stack article[data-choice=keep] [data-action=keep]{display:block;left:16px;transform:rotate(-9deg)}
.bt-deck-stack article[data-choice=dismiss] [data-action=dismiss]{display:block;right:16px;transform:rotate(9deg)}
.bt-deck-actions{display:flex;justify-content:center;gap:clamp(6px,2cqw,20px);margin-top:44px;flex-wrap:wrap}
.bt-board .bt-deck-actions button{padding:11px 17px;border-radius:999px;font-weight:600;color:var(--choice);border-color:color-mix(in srgb,var(--choice) 25%,transparent);background:color-mix(in srgb,var(--choice) 7%,transparent)}
.bt-board .bt-deck-actions button:hover{background:color-mix(in srgb,var(--choice) 16%,transparent)}
@container (max-width:440px){.bt-board .bt-deck-actions button{padding:9px}.bt-deck-stack article{padding:16px}}
.bt-mem-page .bt-mem-primary:hover{color:var(--bt-accent-ink);filter:brightness(1.1)}
@container (max-width:520px){.bt-library-row{padding:12px}}
.bt-mem-page summary{cursor:pointer;padding-block:14px}
.bt-mem-pick{max-height:44vh;overflow:auto}
.bt-mem-pick label{display:flex;gap:10px;align-items:center;border-top:1px solid var(--bb-rule);padding:10px 4px;cursor:pointer}
.bt-mem-pick span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}
.bt-mem-pick input{accent-color:var(--bt-accent)}
.bt-mem-page [role=alert]{color:var(--bt-warn)}
`
