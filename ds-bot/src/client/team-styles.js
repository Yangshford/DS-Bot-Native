export const TEAM_CSS = `
.bt-native-team .bt-tw-area{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,var(--bt-ink))}
.bt-native-team section>.bt-native-head:not(.bt-tw-area){padding-left:10px}
.bt-native-team .bt-tw-area.bt-tw-row{border-top:1px solid var(--dsw-alias-border-l3,var(--bt-line));border-radius:0;padding-top:5px;margin-top:6px}
.bt-tw-guard svg,.bt-tw-notice.private-rule svg{width:15px;height:15px;flex:none}
.bt-tw-guard,.bt-tw-guard small{color:color-mix(in srgb,var(--bt-warn) 70%,currentColor)}
.bt-tw-notice.private-rule{background:color-mix(in srgb,var(--bt-green) 11%,transparent)}
.bt-tw-notice.private-rule small{margin-top:6px}
.bt-tw-field textarea{font:inherit;color:inherit;resize:vertical;border:1px solid var(--tw-line);border-radius:8px;padding:9px;background:var(--tw-box);outline-color:var(--bt-accent)}
.bt-tw-app{display:flex;position:relative;flex:1;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;container:twins / inline-size;background:var(--dsw-alias-bg-base,var(--bt-main));color:var(--dsw-alias-label-primary,var(--bt-ink));font:14px/1.6 var(--bt-font,sans-serif);--tw-muted:var(--dsw-alias-label-secondary,var(--bt-ink-2));--tw-line:var(--dsw-alias-border-l3,var(--bt-line));--tw-box:color-mix(in srgb,currentColor 5%,transparent);--tw-blue:color-mix(in srgb,var(--bt-accent) 72%,currentColor)}
.bt-tw-app *{box-sizing:border-box}
.bt-tw-app small{font-size:12px;color:var(--tw-muted);display:block}
.bt-tw-app strong{font-size:16px;font-weight:600;overflow-wrap:anywhere}
.bt-tw-row,.bt-tw-center{display:flex;gap:9px;align-items:center;min-width:0}
.bt-tw-center{justify-content:center;margin:18px 0 24px;flex-wrap:wrap}
.bt-tw-grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.bt-tw-grow small,.bt-tw-grow strong{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.bt-tw-flex,.bt-tw-aside{display:flex;min-width:0;min-height:0;flex-direction:column;flex:1}
.bt-tw-aside{border-left:1px solid var(--tw-line);flex:0 0 clamp(290px,32%,395px);background:var(--dsw-alias-bg-base,var(--bt-main))}
.bt-tw-head{border-bottom:1px solid var(--tw-line);padding:13px 20px;min-height:72px}
.bt-tw-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.bt-tw-history,.bt-tw-foot{max-width:872px;width:100%;margin:0 auto;padding:0 28px 10px}
.bt-tw-foot{padding-bottom:16px}
.bt-tw-message{display:flex;align-items:flex-start;gap:10px;margin:22px 0}
.bt-tw-message.mine{flex-direction:row-reverse}
.bt-tw-line{max-width:80%;display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}
.mine>.bt-tw-line{align-items:flex-end}
.bt-tw-line>.bt-tw-row{font-size:13px;flex-wrap:wrap}
.bt-tw-bubble{background:var(--tw-box);padding:10px 15px;white-space:pre-wrap;border-radius:4px 16px 16px 16px;line-height:1.75;overflow-wrap:anywhere;max-width:100%}
.mine .bt-tw-bubble{background:color-mix(in srgb,var(--bt-accent) 19%,transparent);border-radius:16px 4px 16px 16px}
.bt-tw-bubble.twin{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bt-accent) 32%,transparent)}
.bt-tw-avatar{background:color-mix(in srgb,var(--bt-green) 20%,transparent);color:color-mix(in srgb,var(--bt-green) 66%,currentColor);border-radius:10px;display:grid;place-items:center;font-size:14px;font-weight:600;width:30px;height:30px;flex:none}
.bt-tw-avatar.mine,.bt-tw-tag.demo,.bt-tw-app .bt-tw-button.soft{background:color-mix(in srgb,var(--bt-accent) 16%,transparent);color:color-mix(in srgb,var(--bt-accent) 68%,currentColor)}
.bt-tw-avatar.group{background:color-mix(in srgb,var(--bt-accent) 20%,transparent);color:color-mix(in srgb,var(--bt-accent) 65%,currentColor)}
.bt-tw-tag{font-size:11px;line-height:18px;white-space:nowrap;padding:0 6px;background:color-mix(in srgb,currentColor 7%,transparent);border-radius:6px;font-weight:500}
.bt-tw-tag.pending{background:color-mix(in srgb,var(--bt-warn) 16%,transparent);color:color-mix(in srgb,var(--bt-warn) 70%,currentColor)}
.bt-tw-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;border:0;border-radius:8px;color:inherit;font:inherit;font-size:13px;background:none;padding:7px 11px;flex:none}
.bt-tw-button.icon-only{width:29px;height:29px;padding:0}
.bt-tw-button:hover,.bt-tw-button:focus-visible{background:var(--tw-box)}
.bt-tw-button:disabled{opacity:.45;cursor:default}
.bt-tw-button.outline{border:1px solid var(--tw-line)}
.bt-tw-button.primary{color:var(--bt-accent-ink);background:var(--bt-accent);font-weight:500}
.bt-tw-button.primary:hover{background:var(--bt-accent)}
.bt-tw-button.danger,.bt-tw-form [role=alert]{color:color-mix(in srgb,var(--bt-danger) 76%,currentColor)}
.bt-tw-row.ops,.bt-tw-row.demo-bar{gap:5px;flex-wrap:wrap;color:var(--tw-muted)}
.bt-tw-row.ops .bt-tw-button,.bt-tw-row.demo-bar .bt-tw-button{font-size:12px;padding:4px 8px}
.bt-tw-row.demo-bar{margin:10px 0 6px}
.bt-tw-row.demo-bar .bt-tw-button{border:1px dashed var(--tw-line)}
.bt-tw-compose{background:var(--tw-box);border-radius:16px;border:1px solid var(--tw-line);padding:12px 14px}
.bt-tw-compose:focus-within{border-color:var(--tw-blue)}
.bt-tw-compose textarea,.bt-tw-field input{font:inherit;background:none;display:block;width:100%;border:0;color:inherit;outline:none;resize:none;padding:0;min-height:54px}
.bt-tw-compose.inside{margin:14px;border-color:var(--bt-green)}
.bt-tw-compose.inside .primary{background:var(--bt-green)}
.bt-tw-quote{max-width:100%;border-left:2px solid var(--tw-muted);padding-left:9px;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin:4px 0;color:var(--tw-muted)}
.bt-tw-form,.bt-tw-stack,.bt-tw-field{display:flex;flex-direction:column;gap:12px;min-width:0}
.bt-tw-form{padding:18px;gap:16px}
.bt-tw-form summary{cursor:pointer}
.bt-tw-form details>.bt-tw-stack{margin-top:12px}
.bt-tw-field{font-size:13px;gap:5px}
.bt-tw-field input{background:var(--tw-box);padding:8px 10px;border:1px solid var(--tw-line);border-radius:8px;min-height:38px}
.bt-tw-field input:focus{border-color:var(--tw-blue)}
.bt-tw-notice,.bt-tw-pair{padding:13px;border-radius:12px;font-size:13px;background:var(--tw-box);overflow-wrap:anywhere}
.bt-tw-notice.private,.bt-tw-pair{margin:15px}
.bt-tw-notice.private{background:color-mix(in srgb,var(--bt-green) 13%,transparent)}
.bt-tw-pair p{white-space:pre-wrap;margin:4px 0 12px}
@container twins (max-width:850px){.bt-tw-aside{position:absolute;inset-block:0;right:0;width:min(370px,100%);box-shadow:-10px 0 25px var(--bt-line)}.bt-tw-head{padding:12px;gap:6px}.bt-tw-history,.bt-tw-foot{padding-inline:16px}}
@container twins (max-width:520px){.bt-tw-head{flex-wrap:wrap}.bt-tw-head>.bt-tw-grow{flex-basis:100%}.bt-tw-line{max-width:86%}.bt-tw-history,.bt-tw-foot{padding-inline:10px}.bt-tw-message{gap:6px}.bt-tw-aside{width:100%}.bt-tw-aside .bt-tw-grow{flex-basis:0}}
`
