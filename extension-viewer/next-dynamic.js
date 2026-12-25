// Client-only replacement for Next's dynamic boundary in the extension build.
import React, { lazy, Suspense } from 'react';
export default function dynamic(load, options) {
  const Component = lazy(load);
  return function ClientDynamic(props) {
    return React.createElement(Suspense, {fallback: options?.loading ? React.createElement(options.loading) : null}, React.createElement(Component, props));
  };
}
