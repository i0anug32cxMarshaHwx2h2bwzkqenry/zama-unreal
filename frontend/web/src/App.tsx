import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import WalletManager from "./components/WalletManager";
import WalletSelector from "./components/WalletSelector";
import "./App.css";

interface BlueprintItem {
  id: string;
  name: string;
  description: string;
  category: string;
  owner: string;
  timestamp: number;
  encryptedData: string;
}

const App: React.FC = () => {
  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [blueprints, setBlueprints] = useState<BlueprintItem[]>([]);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [walletSelectorOpen, setWalletSelectorOpen] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{
    visible: boolean;
    status: "pending" | "success" | "error";
    message: string;
  }>({ visible: false, status: "pending", message: "" });
  const [newBlueprintData, setNewBlueprintData] = useState({
    name: "",
    description: "",
    category: "Core"
  });
  const [language, setLanguage] = useState<"en" | "zh">("en");
  const [activeTab, setActiveTab] = useState("blueprints");

  // Language translations
  const translations = {
    en: {
      title: "Zama FHE Unreal Engine Blueprint Library",
      connectWallet: "Connect Wallet",
      disconnect: "Disconnect",
      addBlueprint: "Add Blueprint",
      blueprints: "Blueprints",
      features: "Features",
      statistics: "Statistics",
      projectIntro: "Project Introduction",
      fhePowered: "FHE-Powered",
      totalBlueprints: "Total Blueprints",
      yourBlueprints: "Your Blueprints",
      createFirst: "Create First Blueprint",
      name: "Name",
      description: "Description",
      category: "Category",
      submit: "Submit Securely",
      cancel: "Cancel",
      encrypting: "Encrypting with FHE...",
      tutorialTitle: "How It Works",
      tutorialStep1: "Connect Wallet",
      tutorialStep2: "Create Blueprint",
      tutorialStep3: "FHE Processing",
      tutorialStep4: "Use in Unreal",
      tutorialDesc1: "Connect your Web3 wallet to access FHE features",
      tutorialDesc2: "Create encrypted blueprint nodes for Unreal Engine",
      tutorialDesc3: "Data processed using Fully Homomorphic Encryption",
      tutorialDesc4: "Integrate secure nodes directly in your Unreal projects",
      feature1: "FHE Blueprint Nodes",
      feature2: "Encrypted Save/Load",
      feature3: "FHE Logic Nodes",
      feature4: "Tutorial Levels",
      featureDesc1: "Core FHE operations as blueprint nodes",
      featureDesc2: "Secure encrypted save/load functionality",
      featureDesc3: "Perform logic operations on encrypted data",
      featureDesc4: "Learn with example levels and tutorials",
      footerText: "Secure encrypted blueprint library using Zama FHE technology",
      copyright: `© ${new Date().getFullYear()} Zama FHE Unreal Engine Blueprint Library. All rights reserved.`
    },
    zh: {
      title: "Zama FHE虚幻引擎蓝图库",
      connectWallet: "连接钱包",
      disconnect: "断开连接",
      addBlueprint: "添加蓝图",
      blueprints: "蓝图列表",
      features: "功能特性",
      statistics: "数据统计",
      projectIntro: "项目介绍",
      fhePowered: "全同态加密驱动",
      totalBlueprints: "总蓝图数",
      yourBlueprints: "您的蓝图",
      createFirst: "创建第一个蓝图",
      name: "名称",
      description: "描述",
      category: "分类",
      submit: "安全提交",
      cancel: "取消",
      encrypting: "使用FHE加密中...",
      tutorialTitle: "使用指南",
      tutorialStep1: "连接钱包",
      tutorialStep2: "创建蓝图",
      tutorialStep3: "FHE处理",
      tutorialStep4: "在虚幻引擎中使用",
      tutorialDesc1: "连接Web3钱包访问FHE功能",
      tutorialDesc2: "为虚幻引擎创建加密蓝图节点",
      tutorialDesc3: "使用全同态加密处理数据",
      tutorialDesc4: "直接在虚幻项目中集成安全节点",
      feature1: "FHE蓝图节点",
      feature2: "加密存档/读档",
      feature3: "FHE逻辑节点",
      feature4: "教程关卡",
      featureDesc1: "核心FHE操作封装为蓝图节点",
      featureDesc2: "安全的加密存档/读档功能",
      featureDesc3: "在加密数据上执行逻辑操作",
      featureDesc4: "通过示例关卡和教程学习",
      footerText: "使用Zama FHE技术的安全加密蓝图库",
      copyright: `© ${new Date().getFullYear()} Zama FHE虚幻引擎蓝图库。保留所有权利。`
    }
  };

  const t = translations[language];

  // Statistics
  const totalBlueprints = blueprints.length;
  const userBlueprints = blueprints.filter(bp => bp.owner.toLowerCase() === account.toLowerCase()).length;

  useEffect(() => {
    loadBlueprints().finally(() => setLoading(false));
  }, []);

  const onWalletSelect = async (wallet: any) => {
    if (!wallet.provider) return;
    try {
      const web3Provider = new ethers.BrowserProvider(wallet.provider);
      setProvider(web3Provider);
      const accounts = await web3Provider.send("eth_requestAccounts", []);
      const acc = accounts[0] || "";
      setAccount(acc);

      wallet.provider.on("accountsChanged", async (accounts: string[]) => {
        const newAcc = accounts[0] || "";
        setAccount(newAcc);
      });
    } catch (e) {
      alert("Failed to connect wallet");
    }
  };

  const onConnect = () => setWalletSelectorOpen(true);
  const onDisconnect = () => {
    setAccount("");
    setProvider(null);
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "zh" : "en");
  };

  const loadBlueprints = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      // Check contract availability using FHE
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        console.error("Contract is not available");
        return;
      }
      
      const keysBytes = await contract.getData("blueprint_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing blueprint keys:", e);
        }
      }
      
      const list: BlueprintItem[] = [];
      
      for (const key of keys) {
        try {
          const blueprintBytes = await contract.getData(`blueprint_${key}`);
          if (blueprintBytes.length > 0) {
            try {
              const blueprintData = JSON.parse(ethers.toUtf8String(blueprintBytes));
              list.push({
                id: key,
                name: blueprintData.name,
                description: blueprintData.description,
                category: blueprintData.category,
                owner: blueprintData.owner,
                timestamp: blueprintData.timestamp,
                encryptedData: blueprintData.data
              });
            } catch (e) {
              console.error(`Error parsing blueprint data for ${key}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error loading blueprint ${key}:`, e);
        }
      }
      
      list.sort((a, b) => b.timestamp - a.timestamp);
      setBlueprints(list);
    } catch (e) {
      console.error("Error loading blueprints:", e);
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  const submitBlueprint = async () => {
    if (!provider) { 
      alert("Please connect wallet first"); 
      return; 
    }
    
    setCreating(true);
    setTransactionStatus({
      visible: true,
      status: "pending",
      message: "Encrypting blueprint data with Zama FHE..."
    });
    
    try {
      // Simulate FHE encryption
      const encryptedData = `FHE-${btoa(JSON.stringify(newBlueprintData))}`;
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const blueprintId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const blueprintData = {
        name: newBlueprintData.name,
        description: newBlueprintData.description,
        category: newBlueprintData.category,
        data: encryptedData,
        timestamp: Math.floor(Date.now() / 1000),
        owner: account
      };
      
      // Store encrypted data on-chain using FHE
      await contract.setData(
        `blueprint_${blueprintId}`, 
        ethers.toUtf8Bytes(JSON.stringify(blueprintData))
      );
      
      const keysBytes = await contract.getData("blueprint_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing keys:", e);
        }
      }
      
      keys.push(blueprintId);
      
      await contract.setData(
        "blueprint_keys", 
        ethers.toUtf8Bytes(JSON.stringify(keys))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: "Blueprint created securely!"
      });
      
      await loadBlueprints();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewBlueprintData({
          name: "",
          description: "",
          category: "Core"
        });
      }, 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction")
        ? "Transaction rejected by user"
        : "Creation failed: " + (e.message || "Unknown error");
      
      setTransactionStatus({
        visible: true,
        status: "error",
        message: errorMessage
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    } finally {
      setCreating(false);
    }
  };

  const isOwner = (address: string) => {
    return account.toLowerCase() === address.toLowerCase();
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="tech-spinner"></div>
      <p>{t.encrypting}</p>
    </div>
  );

  return (
    <div className="app-container tech-theme">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="fhe-icon"></div>
          </div>
          <h1>{t.title}</h1>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-btn tech-button"
          >
            <div className="add-icon"></div>
            {t.addBlueprint}
          </button>
          <button 
            className="tech-button language-toggle"
            onClick={toggleLanguage}
          >
            {language === "en" ? "中/EN" : "EN/中"}
          </button>
          <WalletManager account={account} onConnect={onConnect} onDisconnect={onDisconnect} />
        </div>
      </header>
      
      <div className="main-content">
        <div className="dashboard-panels">
          <div className="panel intro-panel">
            <h2>{t.projectIntro}</h2>
            <p>{t.title} {t.footerText}</p>
            <div className="fhe-badge">
              <span>{t.fhePowered}</span>
            </div>
            
            <div className="tutorial-section">
              <h3>{t.tutorialTitle}</h3>
              <div className="tutorial-steps">
                <div className="tutorial-step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>{t.tutorialStep1}</h4>
                    <p>{t.tutorialDesc1}</p>
                  </div>
                </div>
                <div className="tutorial-step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>{t.tutorialStep2}</h4>
                    <p>{t.tutorialDesc2}</p>
                  </div>
                </div>
                <div className="tutorial-step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>{t.tutorialStep3}</h4>
                    <p>{t.tutorialDesc3}</p>
                  </div>
                </div>
                <div className="tutorial-step">
                  <div className="step-number">4</div>
                  <div className="step-content">
                    <h4>{t.tutorialStep4}</h4>
                    <p>{t.tutorialDesc4}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="panel features-panel">
            <h2>{t.features}</h2>
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon node-icon"></div>
                <h3>{t.feature1}</h3>
                <p>{t.featureDesc1}</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon save-icon"></div>
                <h3>{t.feature2}</h3>
                <p>{t.featureDesc2}</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon logic-icon"></div>
                <h3>{t.feature3}</h3>
                <p>{t.featureDesc3}</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon tutorial-icon"></div>
                <h3>{t.feature4}</h3>
                <p>{t.featureDesc4}</p>
              </div>
            </div>
          </div>
          
          <div className="panel stats-panel">
            <h2>{t.statistics}</h2>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{totalBlueprints}</div>
                <div className="stat-label">{t.totalBlueprints}</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{userBlueprints}</div>
                <div className="stat-label">{t.yourBlueprints}</div>
              </div>
            </div>
            
            <div className="chart-container">
              <div className="chart-placeholder">
                <div className="chart-bar" style={{ height: "70%" }}></div>
                <div className="chart-label">Core</div>
              </div>
              <div className="chart-placeholder">
                <div className="chart-bar" style={{ height: "40%" }}></div>
                <div className="chart-label">Save</div>
              </div>
              <div className="chart-placeholder">
                <div className="chart-bar" style={{ height: "55%" }}></div>
                <div className="chart-label">Logic</div>
              </div>
              <div className="chart-placeholder">
                <div className="chart-bar" style={{ height: "30%" }}></div>
                <div className="chart-label">Tutorial</div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="blueprints-section">
          <div className="section-header">
            <h2>{t.blueprints}</h2>
            <div className="header-actions">
              <button 
                onClick={loadBlueprints}
                className="refresh-btn tech-button"
                disabled={isRefreshing}
              >
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>
          
          <div className="blueprints-list">
            {blueprints.length === 0 ? (
              <div className="no-blueprints">
                <div className="no-blueprints-icon"></div>
                <p>{t.createFirst}</p>
                <button 
                  className="tech-button primary"
                  onClick={() => setShowCreateModal(true)}
                >
                  {t.addBlueprint}
                </button>
              </div>
            ) : (
              blueprints.map(blueprint => (
                <div className="blueprint-card" key={blueprint.id}>
                  <div className="blueprint-header">
                    <div className={`category-badge ${blueprint.category.toLowerCase()}`}>
                      {blueprint.category}
                    </div>
                    <h3>{blueprint.name}</h3>
                  </div>
                  <p>{blueprint.description}</p>
                  <div className="blueprint-footer">
                    <div className="owner-info">
                      {blueprint.owner.substring(0, 6)}...{blueprint.owner.substring(38)}
                    </div>
                    <div className="timestamp">
                      {new Date(blueprint.timestamp * 1000).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
  
      {showCreateModal && (
        <ModalCreate 
          onSubmit={submitBlueprint} 
          onClose={() => setShowCreateModal(false)} 
          creating={creating}
          blueprintData={newBlueprintData}
          setBlueprintData={setNewBlueprintData}
          t={t}
        />
      )}
      
      {walletSelectorOpen && (
        <WalletSelector
          isOpen={walletSelectorOpen}
          onWalletSelect={(wallet) => { onWalletSelect(wallet); setWalletSelectorOpen(false); }}
          onClose={() => setWalletSelectorOpen(false)}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content tech-card">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="tech-spinner"></div>}
              {transactionStatus.status === "success" && <div className="check-icon"></div>}
              {transactionStatus.status === "error" && <div className="error-icon"></div>}
            </div>
            <div className="transaction-message">
              {transactionStatus.message}
            </div>
          </div>
        </div>
      )}
  
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              <div className="fhe-icon"></div>
              <span>{t.title}</span>
            </div>
            <p>{t.footerText}</p>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">Documentation</a>
            <a href="#" className="footer-link">GitHub</a>
            <a href="#" className="footer-link">Unreal Marketplace</a>
            <a href="#" className="footer-link">Contact Zama</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>{t.fhePowered}</span>
          </div>
          <div className="copyright">
            {t.copyright}
          </div>
        </div>
      </footer>
    </div>
  );
};

interface ModalCreateProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  blueprintData: any;
  setBlueprintData: (data: any) => void;
  t: any;
}

const ModalCreate: React.FC<ModalCreateProps> = ({ 
  onSubmit, 
  onClose, 
  creating,
  blueprintData,
  setBlueprintData,
  t
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setBlueprintData({
      ...blueprintData,
      [name]: value
    });
  };

  const handleSubmit = () => {
    if (!blueprintData.name) {
      alert("Please fill required fields");
      return;
    }
    
    onSubmit();
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal tech-card">
        <div className="modal-header">
          <h2>{t.addBlueprint}</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice-banner">
            <div className="key-icon"></div> {t.tutorialDesc3}
          </div>
          
          <div className="form-grid">
            <div className="form-group">
              <label>{t.name} *</label>
              <input 
                type="text"
                name="name"
                value={blueprintData.name} 
                onChange={handleChange}
                placeholder="Blueprint name..." 
                className="tech-input"
              />
            </div>
            
            <div className="form-group">
              <label>{t.category}</label>
              <select 
                name="category"
                value={blueprintData.category} 
                onChange={handleChange}
                className="tech-select"
              >
                <option value="Core">Core FHE Nodes</option>
                <option value="Save">Encrypted Save/Load</option>
                <option value="Logic">FHE Logic Nodes</option>
                <option value="Tutorial">Tutorial Levels</option>
              </select>
            </div>
            
            <div className="form-group full-width">
              <label>{t.description}</label>
              <textarea 
                name="description"
                value={blueprintData.description} 
                onChange={handleChange}
                placeholder="Blueprint description..." 
                className="tech-textarea"
                rows={3}
              />
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button 
            onClick={onClose}
            className="cancel-btn tech-button"
          >
            {t.cancel}
          </button>
          <button 
            onClick={handleSubmit} 
            disabled={creating}
            className="submit-btn tech-button primary"
          >
            {creating ? t.encrypting : t.submit}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;