import type { SVGProps } from "react";

export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 3 78 36" xmlns="http://www.w3.org/2000/svg">
      <text
        x="0"
        y="33"
        fill="currentColor"
        fontFamily="system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
        fontSize="36"
        fontWeight="700"
      >
        {/* oxlint-disable-next-line t3code/no-untranslated-copy -- Hehe Code brand wordmark */}
        {"呵呵"}
      </text>
    </svg>
  );
}
