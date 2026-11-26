import { Buffer } from 'buffer'
globalThis.Buffer = Buffer

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui'
import '@solana/wallet-adapter-react-ui/styles.css'
import App from './App.jsx'
import { DEVNET_ENDPOINT } from './wallet.js'
import './styles.css'

// wallets=[] 이면 Wallet Standard 를 따르는 지갑(Phantom, MetaMask, Solflare, Backpack 등)을 자동으로 찾아요
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConnectionProvider endpoint={DEVNET_ENDPOINT}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          <App />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  </StrictMode>,
)
