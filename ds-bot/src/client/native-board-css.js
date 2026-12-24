export const BOARD_CSS = `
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
.bt-mem-filters{display:grid;gap:12px;grid-template-columns:1fr minmax(140px,30%);margin-bottom:6px}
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
.bt-review-deck{padding:24px 0 32px;overflow:hidden}
.bt-review-deck article{max-width:530px;min-height:250px;margin:auto;background:var(--bt-card);box-shadow:0 9px 0 -4px var(--bb-rule),0 18px 0 -8px var(--bb-fill);touch-action:pan-y;user-select:none;cursor:grab}
.bt-review-deck article:active{cursor:grabbing}
.bt-review-deck .bt-library-content{display:grid;align-items:center;font-size:18px;padding:14px 2px}
.bt-review-deck footer{justify-content:space-between}
.bt-mem-page .bt-mem-primary:hover{color:var(--bt-accent-ink);filter:brightness(1.1)}
@container (max-width:520px){.bt-mem-filters{grid-template-columns:1fr}.bt-library-row{padding:12px}}
.bt-mem-page summary{cursor:pointer;padding-block:14px}
.bt-mem-pick{max-height:44vh;overflow:auto}
.bt-mem-pick label{display:flex;gap:10px;align-items:center;border-top:1px solid var(--bb-rule);padding:10px 4px;cursor:pointer}
.bt-mem-pick span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}
.bt-mem-pick input{accent-color:var(--bt-accent)}
.bt-mem-page [role=alert]{color:var(--bt-warn)}
`
