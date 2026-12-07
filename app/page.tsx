import { Pied } from "./composants/Pied";
import { Recherche } from "./composants/Recherche";
/** Les craintes du dirigeant, auxquelles les meilleurs courtiers répondent dès l'accueil. Chaque réponse est vraie du code d'aujourd'hui. */
const QUESTIONS: [string, string][] = [
  ["Who finds out that I'm thinking of selling?", "No one, until you decide. Buyers are approached without your name or your town. Your name is only given to a buyer who has signed a confidentiality agreement, and only if you say yes."],
  ["What if I'm not ready to sell?", "Your company profile and your list of buyers are free and commit you to nothing. Nothing is sent to anyone before you sign the mandate. You can leave your email and come back when the time is right."],
  ["What if I already have a buyer in mind?", "The fee is only due on a sale to a buyer introduced by Shlomo. A sale to someone you found yourself costs you nothing. And you can strike any company off your list before it is contacted."],
  ["How is Shlomo paid?", "5% of the sale price, with a minimum of £5,000, and only once the sale completes with a buyer Shlomo introduced. No upfront fee, no monthly retainer."],
];

export default function Accueil() {
  return (
    <div className="page">
      <header className="haut">
        <a className="logo" href="/">Shlomo.ai</a>
      </header>

      <main className="hero">
        <h1>
          Selling your business <span>has never been this simple.</span>
        </h1>
        <p className="sous">
          Enter your website or your company number. Shlomo finds the companies with a real reason to buy yours, in minutes, and does the legwork for you.
        </p>

        <Recherche />

        <ul className="garanties">
          <li>Free until you sign the mandate</li>
          <li>Nothing is sent without your say-so</li>
          <li>Your name stays hidden from buyers</li>
        </ul>
      </main>

      <section className="suite" aria-label="What Shlomo does next">
        <b>What Shlomo does next, without you</b>
        <ol className="six">
          <li>Understands your company</li>
          <li>Studies your market</li>
          <li>Defines the buyer profiles</li>
          <li>Finds the companies that could buy</li>
          <li>Finds the right person</li>
          <li>Prepares the approach</li>
        </ol>
      </section>

      <section className="vendre" aria-label="Why Shlomo">
        <div className="bloc">
          <h2>Others wait for a buyer to sign up. Shlomo goes and finds one.</h2>
          <p>An online listing only reaches people who are already looking. Shlomo starts from your company number, searches the Companies House register of every UK company, keeps those with a specific reason to buy you, and prepares the message for the person who decides.</p>
        </div>

        <ul className="preuves">
          <li>
            <b>It hunts instead of listing</b>
            <p>No public advert. Companies in your trade or a related one, your size or larger, ranked one by one with the reason for their interest.</p>
          </li>
          <li>
            <b>You stay anonymous and you decide</b>
            <p>Your name is only given to a buyer who has signed a non-disclosure agreement, and only if you say yes. The asking price is the one you set.</p>
          </li>
          <li>
            <b>Everything can be checked</b>
            <p>Every fact shows its source, every message is reviewed before it goes, and you see who has opened your documents.</p>
          </li>
        </ul>

        <div className="bloc">
          <h2>What you do, what Shlomo does</h2>
          <div className="partage">
            <div>
              <span>You</span>
              <ul>
                <li>Give your website or company number</li>
                <li>Sign the mandate</li>
                <li>Set your price and upload your documents</li>
                <li>Say yes or no to each buyer and each offer</li>
              </ul>
            </div>
            <div>
              <span>Shlomo</span>
              <ul>
                <li>Understands your company</li>
                <li>Finds and ranks the buyers</li>
                <li>Identifies the person who decides and writes the approach</li>
                <li>Handles the conversations up to the offer</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="bloc questions">
          <h2>The questions owners ask first</h2>
          {QUESTIONS.map(([q, r]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{r}</p>
            </details>
          ))}
        </div>

        <div className="bloc prix">
          <h2>Nothing to pay before the sale.</h2>
          <p>Your company profile and your list of buyers are free. If the sale completes with a buyer introduced by Shlomo, the fee is 5% of the price, with a minimum of £5,000. Otherwise, you owe nothing.</p>
          <a className="bouton" href="#q">Find my buyers</a>
        </div>
      </section>

      <p className="pied">Shlomo is an artificial intelligence. Its figures are indicative and do not replace your accountant or a professional valuation.</p>
      <Pied />
    </div>
  );
}
