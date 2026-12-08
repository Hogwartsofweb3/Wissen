export default function Home() {
  return (
    <div className="wrap">
      <header className="nav">
        <span className="brand">Wissen</span>
        <span className="pill">Solana research · devnet</span>
      </header>

      <section className="hero">
        <span className="pill">Under construction</span>
        <h1>
          Solana research that <em>gets graded.</em>
        </h1>
        <p className="lead">
          Each week Wissen finds which Solana sectors are gaining market share, publishes a narrative note, and stamps
          every forecast on Solana so it can never be edited, only scored.
        </p>
      </section>

      <section className="grid">
        <div className="card">
          <h3>Rotation tracker</h3>
          <p>Week-on-week change in each sector&apos;s share of tracked Solana market cap.</p>
        </div>
        <div className="card">
          <h3>Scorecard</h3>
          <p>Every call scored Hit, Miss or Open against fresh data.</p>
        </div>
        <div className="card">
          <h3>Verified on Solana</h3>
          <p>Forecasts are hashed and stamped with the Memo program. Verify any call yourself.</p>
        </div>
      </section>

      <footer className="footer">
        <p>
          Research, not financial advice. Data by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
            CoinGecko API
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
