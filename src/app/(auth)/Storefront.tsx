export function Storefront() {
  return (
    <svg aria-hidden="true" viewBox="0 0 500 310" className="mt-8 w-full">
      <circle cx="357" cy="126" r="98" fill="#ffbb47" />
      <path fill="#277563" d="M0 280V172h44v-50h38v88h310v-65h40v45h35v-27h33v117z"/>
      <path d="M0 281H500M38 297h126m190 0h100" stroke="#74b69c" strokeWidth="3" strokeLinecap="round"/>
      <g stroke="#073c34" strokeWidth="4" strokeLinejoin="round">
        <path fill="#ffedc4" d="M103 92h294v188H103z"/>
        <rect x="105" y="46" width="290" height="55" rx="8" fill="#a0e3bf"/>
        <text x="250" y="83" textAnchor="middle" fontSize="29" fontWeight="800" fill="#073c34" stroke="none">Koprice</text>
        <path fill="#438e80" d="M125 153h146v96H125zM294 155h80v125h-80z"/>
        <path d="M334 156v124m-136-125v94m-73-47h146"/>
        <path d="M144 190l21-21m-18 62 12-12m151-26 9-9m31 9 9-9" stroke="#bcf4db" strokeLinecap="round"/>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} fill={i % 2 ? "#fff3d8" : "#ff9f30"}
            d={`M${105+i*36.25} 99h36.25L${82+(i+1)*42} 139v5a21 21 0 0 1-42 0v-5z`} />
        ))}
        <path d="M82 139h336"/>
        <path fill="#84dba6" d="M69 243Q19 236 24 200q26 0 39 25-23-54 3-62 22 20 7 64 14-33 31-30 2 32-35 46z"/>
        <path fill="#ffad42" d="M42 239h51l-8 41H50z"/>
        <path fill="#ed9952" d="M385 237h55v43h-55zM411 194h55v43h-55zM440 237h47v43h-47z"/>
        <path stroke="#ffe2a6" strokeWidth="10" d="M413 239v14m25-57v14m26 29v14"/>
      </g>
    </svg>
  );
}
