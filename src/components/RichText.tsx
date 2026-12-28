import React from 'react';

interface RichTextProps {
  /** A sentence from the translations, with the part to emphasise between `**` marks. */
  text: string;
  strongClassName?: string;
}

/** Shows a translated sentence, so its emphasised part can sit wherever each language needs it. */
export const RichText: React.FC<RichTextProps> = ({ text, strongClassName }) => (
  <>
    {text.split('**').map((part, index) =>
      index % 2 === 1 ? (
        <strong key={index} className={strongClassName}>
          {part}
        </strong>
      ) : (
        part
      )
    )}
  </>
);
