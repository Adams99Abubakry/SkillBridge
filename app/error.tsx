'use client'
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <main id="main" className="wrap public-content"><h1>Something went wrong.</h1><p>Try loading this page again.</p><button className="btn primary" onClick={reset}>Try again</button></main>}
