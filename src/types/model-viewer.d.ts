import * as React from 'react';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          'ios-src'?: string;
          poster?: string;
          alt?: string;
          ar?: boolean | '';
          'ar-modes'?: string;
          'ar-scale'?: string;
          'camera-controls'?: boolean | '';
          'auto-rotate'?: boolean | '';
          'shadow-intensity'?: string | number;
          'exposure'?: string | number;
          loading?: 'auto' | 'lazy' | 'eager';
          reveal?: 'auto' | 'interaction' | 'manual';
          'interaction-prompt'?: 'auto' | 'when-focused' | 'none';
          'touch-action'?: string;
          slot?: string;
          style?: React.CSSProperties;
          ref?: any;
        },
        HTMLElement
      >;
    }
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          'ios-src'?: string;
          poster?: string;
          alt?: string;
          ar?: boolean | '';
          'ar-modes'?: string;
          'ar-scale'?: string;
          'camera-controls'?: boolean | '';
          'auto-rotate'?: boolean | '';
          'shadow-intensity'?: string | number;
          'exposure'?: string | number;
          loading?: 'auto' | 'lazy' | 'eager';
          reveal?: 'auto' | 'interaction' | 'manual';
          'interaction-prompt'?: 'auto' | 'when-focused' | 'none';
          'touch-action'?: string;
          slot?: string;
          style?: React.CSSProperties;
          ref?: any;
        },
        HTMLElement
      >;
    }
  }
}
