// Data Security System - Vanilla JS Prototype
// All data stored in localStorage

class SecuritySystem {
  constructor() {
    this.currentUser = null
    this.currentPage = "home"
    this.users = this.loadUsers()
    this.securityLogs = this.loadSecurityLogs()
    this.init()
  }

  init() {
    this.checkAuth()
    this.render()
    this.attachEventListeners()
  }

  // Data Management
  loadUsers() {
    const stored = localStorage.getItem("users")
    if (!stored) {
      const defaultUsers = [
        {
          id: "1",
          email: "admin@securevault.com",
          password: this.hashPassword("admin123"),
          role: "admin",
          twoFAEnabled: true,
          twoFASecret: "123456",
          createdAt: new Date().toISOString(),
          lastLogin: null,
          status: "active",
        },
        {
          id: "2",
          email: "user@securevault.com",
          password: this.hashPassword("user123"),
          role: "user",
          twoFAEnabled: false,
          twoFASecret: null,
          createdAt: new Date().toISOString(),
          lastLogin: null,
          status: "active",
        },
      ]
      localStorage.setItem("users", JSON.stringify(defaultUsers))
      return defaultUsers
    }
    return JSON.parse(stored)
  }

  loadSecurityLogs() {
    const stored = localStorage.getItem("securityLogs")
    return stored ? JSON.parse(stored) : []
  }

  saveUsers() {
    localStorage.setItem("users", JSON.stringify(this.users))
  }

  saveSecurityLogs() {
    localStorage.setItem("securityLogs", JSON.stringify(this.securityLogs))
  }

  addSecurityLog(action, details, userId = null) {
    this.securityLogs.push({
      id: Date.now().toString(),
      action,
      details,
      userId: userId || this.currentUser?.id,
      timestamp: new Date().toISOString(),
      ipAddress: "192.168.1.1",
    })
    this.saveSecurityLogs()
  }

  // Authentication
  hashPassword(password) {
    // Simple hash for demo (not secure for production)
    let hash = 0
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash = hash & hash
    }
    return hash.toString()
  }

  checkAuth() {
    const stored = localStorage.getItem("currentUser")
    if (stored) {
      this.currentUser = JSON.parse(stored)
      this.currentPage = this.currentUser.role === "admin" ? "admin-dashboard" : "user-dashboard"
    }
  }

  login(email, password) {
    const user = this.users.find((u) => u.email === email)
    if (!user) {
      return { success: false, message: "User not found" }
    }
    if (user.password !== this.hashPassword(password)) {
      this.addSecurityLog("LOGIN_FAILED", `Failed login attempt for ${email}`)
      return { success: false, message: "Invalid password" }
    }
    if (user.status !== "active") {
      return { success: false, message: "Account is disabled" }
    }

    // Check if 2FA is enabled
    if (user.twoFAEnabled) {
      localStorage.setItem("pendingUser", JSON.stringify(user))
      this.currentPage = "verify-2fa"
      this.addSecurityLog("LOGIN_2FA_REQUIRED", `2FA verification required for ${email}`, user.id)
      return { success: true, requiresTwoFA: true }
    }

    this.currentUser = user
    user.lastLogin = new Date().toISOString()
    this.saveUsers()
    localStorage.setItem("currentUser", JSON.stringify(user))
    this.addSecurityLog("LOGIN_SUCCESS", `User logged in`, user.id)
    this.currentPage = user.role === "admin" ? "admin-dashboard" : "user-dashboard"
    return { success: true }
  }

  // Updated signup to accept role
  signup(email, password, confirmPassword, role = "user") {
    if (password !== confirmPassword) {
      return { success: false, message: "Passwords do not match" }
    }
    if (password.length < 6) {
      return { success: false, message: "Password must be at least 6 characters" }
    }
    if (this.users.find((u) => u.email === email)) {
      return { success: false, message: "Email already exists" }
    }

    const newUser = {
      id: Date.now().toString(),
      email,
      password: this.hashPassword(password),
      role, // Now user-selected
      twoFAEnabled: false,
      twoFASecret: null,
      createdAt: new Date().toISOString(),
      lastLogin: null,
      status: "active",
    }

    this.users.push(newUser)
    this.saveUsers()
    this.addSecurityLog("USER_SIGNUP", `New ${role} registered: ${email}`)
    return { success: true, message: "Account created successfully" }
  }

  verify2FA(code) {
    const pendingUser = JSON.parse(localStorage.getItem("pendingUser"))
    if (!pendingUser) {
      return { success: false, message: "2FA session expired" }
    }

    // For demo, accept any 6-digit code or the secret
    if (code === pendingUser.twoFASecret || code.length === 6) {
      this.currentUser = pendingUser
      localStorage.setItem("currentUser", JSON.stringify(pendingUser))
      localStorage.removeItem("pendingUser")
      this.addSecurityLog("2FA_VERIFIED", `2FA verification successful`, pendingUser.id)
      this.currentPage = pendingUser.role === "admin" ? "admin-dashboard" : "user-dashboard"
      return { success: true }
    }

    this.addSecurityLog("2FA_FAILED", `Failed 2FA attempt`, pendingUser.id)
    return { success: false, message: "Invalid 2FA code" }
  }

  setup2FA() {
    if (!this.currentUser) return null
    const secret = Math.random().toString().substring(2, 8)
    return {
      secret,
      qrCode: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=2FA-${secret}`,
    }
  }

  confirm2FA(code) {
    if (!this.currentUser) {
      return { success: false, message: "Not authenticated" }
    }

    const user = this.users.find((u) => u.id === this.currentUser.id)
    if (!user) {
      return { success: false, message: "User not found" }
    }

    // For demo, accept any 6-digit code
    if (code.length === 6) {
      user.twoFAEnabled = true
      user.twoFASecret = code
      this.currentUser.twoFAEnabled = true
      this.currentUser.twoFASecret = code
      this.saveUsers()
      localStorage.setItem("currentUser", JSON.stringify(this.currentUser))
      this.addSecurityLog("2FA_ENABLED", `2FA enabled for user`, user.id)
      return { success: true, message: "2FA enabled successfully" }
    }

    return { success: false, message: "Invalid code" }
  }

  logout() {
    if (this.currentUser) {
      this.addSecurityLog("LOGOUT", `User logged out`, this.currentUser.id)
    }
    this.currentUser = null
    localStorage.removeItem("currentUser")
    localStorage.removeItem("pendingUser")
    this.currentPage = "home"
  }

  // Admin Functions
  getUsers() {
    return this.users
  }

  disableUser(userId) {
    const user = this.users.find((u) => u.id === userId)
    if (user) {
      user.status = "disabled"
      this.saveUsers()
      this.addSecurityLog("USER_DISABLED", `User disabled: ${user.email}`)
      return { success: true }
    }
    return { success: false }
  }

  enableUser(userId) {
    const user = this.users.find((u) => u.id === userId)
    if (user) {
      user.status = "active"
      this.saveUsers()
      this.addSecurityLog("USER_ENABLED", `User enabled: ${user.email}`)
      return { success: true }
    }
    return { success: false }
  }

  getSecurityLogs() {
    return this.securityLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  }

  getStats() {
    const totalUsers = this.users.length
    const twoFAEnabled = this.users.filter((u) => u.twoFAEnabled).length
    const activeUsers = this.users.filter((u) => u.status === "active").length
    const securityEvents = this.securityLogs.length

    return {
      totalUsers,
      twoFAEnabled,
      activeUsers,
      securityEvents,
      twoFAAdoption: ((twoFAEnabled / totalUsers) * 100).toFixed(1),
    }
  }

  // UI Rendering
  render() {
    const app = document.getElementById("app")
    app.innerHTML = ""

    if (!this.currentUser) {
      if (this.currentPage === "login") {
        app.appendChild(this.renderLogin())
      } else if (this.currentPage === "signup") {
        app.appendChild(this.renderSignup())
      } else if (this.currentPage === "verify-2fa") {
        app.appendChild(this.renderVerify2FA())
      } else {
        app.appendChild(this.renderHome())
      }
    } else {
      if (this.currentUser.role === "admin") {
        if (this.currentPage === "admin-dashboard") {
          app.appendChild(this.renderAdminDashboard())
        } else if (this.currentPage === "admin-users") {
          app.appendChild(this.renderAdminUsers())
        } else if (this.currentPage === "admin-security") {
          app.appendChild(this.renderAdminSecurity())
        } else if (this.currentPage === "admin-settings") {
          app.appendChild(this.renderAdminSettings())
        }
      } else {
        if (this.currentPage === "user-dashboard") {
          app.appendChild(this.renderUserDashboard())
        } else if (this.currentPage === "user-security") {
          app.appendChild(this.renderUserSecurity())
        } else if (this.currentPage === "user-profile") {
          app.appendChild(this.renderUserProfile())
        } else if (this.currentPage === "setup-2fa") {
          app.appendChild(this.renderSetup2FA())
        }
      }
    }
  }

  renderHome() {
    const container = document.createElement("div")
    container.className = "flex flex-col items-center justify-center min-h-screen"
    container.innerHTML = `
            <div class="card" style="max-width: 400px; width: 100%;">
                <div class="card-header">
                    <div class="card-title">Secure Authentication</div>
                    <div class="card-description">Get started with 2FA protection</div>
                </div>
                <div class="card-content">
                    <button class="btn btn-primary" onclick="app.goToPage('login')">Login</button>
                    <button class="btn btn-secondary" onclick="app.goToPage('signup')">Sign Up</button>
                </div>
            </div>
        `
    return container
  }

  renderLogin() {
    const container = document.createElement("div")
    container.className = "flex flex-col items-center justify-center min-h-screen"
    container.innerHTML = `
            <div class="card" style="max-width: 400px; width: 100%;">
                <div class="card-header">
                    <div class="card-title">Login</div>
                    <div class="card-description">Enter your credentials</div>
                </div>
                <div class="card-content">
                    <div id="loginAlert"></div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" id="loginEmail" class="form-input" placeholder="your@email.com">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Password</label>
                        <input type="password" id="loginPassword" class="form-input" placeholder="••••••••">
                    </div>
                    <button class="btn btn-primary" onclick="app.handleLogin()">Login</button>
                    <button class="btn btn-secondary" onclick="app.goToPage('home')">Back</button>
                    <p class="text-center text-sm text-secondary mt-4">
                        Don't have an account? <a href="#" onclick="app.goToPage('signup'); return false;" style="color: var(--accent);">Sign up</a>
                    </p>
                </div>
            </div>
        `
    return container
  }

  // Updated signup form with account type selection
  renderSignup() {
    const container = document.createElement("div")
    container.className = "flex flex-col items-center justify-center min-h-screen"
    container.innerHTML = `
            <div class="card" style="max-width: 400px; width: 100%;">
                <div class="card-header">
                    <div class="card-title">Sign Up</div>
                    <div class="card-description">Create a new account</div>
                </div>
                <div class="card-content">
                    <div id="signupAlert"></div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" id="signupEmail" class="form-input" placeholder="your@email.com">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Password</label>
                        <input type="password" id="signupPassword" class="form-input" placeholder="••••••••">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Confirm Password</label>
                        <input type="password" id="signupConfirm" class="form-input" placeholder="••••••••">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Account Type</label>
                        <select id="signupRole" class="form-select">
                            <option value="user" selected>User</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>
                    <button class="btn btn-primary" onclick="app.handleSignup()">Sign Up</button>
                    <button class="btn btn-secondary" onclick="app.goToPage('home')">Back</button>
                    <p class="text-center text-sm text-secondary mt-4">
                        Already have an account? <a href="#" onclick="app.goToPage('login'); return false;" style="color: var(--accent);">Login</a>
                    </p>
                </div>
            </div>
        `
    return container
  }

  renderVerify2FA() {
    const container = document.createElement("div")
    container.className = "flex flex-col items-center justify-center min-h-screen"
    container.innerHTML = `
            <div class="card" style="max-width: 400px; width: 100%;">
                <div class="card-header">
                    <div class="card-title">Verify 2FA Code</div>
                    <div class="card-description">Enter the 6-digit code from your authenticator</div>
                </div>
                <div class="card-content">
                    <div id="twoFAAlert"></div>
                    <div class="otp-container">
                        <input type="text" class="otp-input" maxlength="1" id="otp1" onkeyup="app.handleOTPInput(this, 'otp2')">
                        <input type="text" class="otp-input" maxlength="1" id="otp2" onkeyup="app.handleOTPInput(this, 'otp3')">
                        <input type="text" class="otp-input" maxlength="1" id="otp3" onkeyup="app.handleOTPInput(this, 'otp4')">
                        <input type="text" class="otp-input" maxlength="1" id="otp4" onkeyup="app.handleOTPInput(this, 'otp5')">
                        <input type="text" class="otp-input" maxlength="1" id="otp5" onkeyup="app.handleOTPInput(this, 'otp6')">
                        <input type="text" class="otp-input" maxlength="1" id="otp6" onkeyup="app.handleOTPInput(this, null)">
                    </div>
                    <button class="btn btn-primary" onclick="app.handleVerify2FA()">Verify</button>
                    <button class="btn btn-secondary" onclick="app.handleLogout()">Cancel</button>
                </div>
            </div>
        `
    return container
  }

  renderAdminDashboard() {
    const container = document.createElement("div")
    const stats = this.getStats()
    const users = this.getUsers()
    const logs = this.getSecurityLogs().slice(0, 10)

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('admin-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-users'); return false;">User Management</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-security'); return false;">Security Logs</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-settings'); return false;">Settings</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">Admin Dashboard</h1>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-label">Total Users</div>
                                <div class="stat-value">${stats.totalUsers}</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">2FA Enabled</div>
                                <div class="stat-value">${stats.twoFAEnabled}</div>
                                <div class="stat-change">${stats.twoFAAdoption}% adoption</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">Active Users</div>
                                <div class="stat-value">${stats.activeUsers}</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">Security Events</div>
                                <div class="stat-value">${stats.securityEvents}</div>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">Recent Security Events</div>
                            </div>
                            <div class="card-content">
                                <table class="table">
                                    <thead>
                                        <tr>
                                            <th>Action</th>
                                            <th>Details</th>
                                            <th>Time</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${logs
                                          .map(
                                            (log) => `
                                            <tr>
                                                <td><span class="badge badge-info">${log.action}</span></td>
                                                <td>${log.details}</td>
                                                <td>${new Date(log.timestamp).toLocaleString()}</td>
                                            </tr>
                                        `,
                                          )
                                          .join("")}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderAdminUsers() {
    const container = document.createElement("div")
    const users = this.getUsers()

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('admin-users'); return false;">User Management</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-security'); return false;">Security Logs</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-settings'); return false;">Settings</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">User Management</h1>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">All Users</div>
                            </div>
                            <div class="card-content">
                                <table class="table">
                                    <thead>
                                        <tr>
                                            <th>Email</th>
                                            <th>Role</th>
                                            <th>2FA</th>
                                            <th>Status</th>
                                            <th>Last Login</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${users
                                          .map(
                                            (user) => `
                                            <tr>
                                                <td>${user.email}</td>
                                                <td><span class="badge badge-info">${user.role}</span></td>
                                                <td>${user.twoFAEnabled ? '<span class="badge badge-success">Enabled</span>' : '<span class="badge badge-danger">Disabled</span>'}</td>
                                                <td><span class="badge ${user.status === "active" ? "badge-success" : "badge-danger"}">${user.status}</span></td>
                                                <td>${user.lastLogin ? new Date(user.lastLogin).toLocaleString() : "Never"}</td>
                                                <td>
                                                    ${
                                                      user.id !== this.currentUser.id
                                                        ? `
                                                        ${
                                                          user.status === "active"
                                                            ? `<button class="btn btn-danger btn-small" onclick="app.disableUser('${user.id}')">Disable</button>`
                                                            : `<button class="btn btn-success btn-small" onclick="app.enableUser('${user.id}')">Enable</button>`
                                                        }
                                                    `
                                                        : '<span class="text-secondary">Current</span>'
                                                    }
                                                </td>
                                            </tr>
                                        `,
                                          )
                                          .join("")}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderAdminSecurity() {
    const container = document.createElement("div")
    const logs = this.getSecurityLogs()

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-users'); return false;">User Management</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('admin-security'); return false;">Security Logs</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-settings'); return false;">Settings</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">Security Logs</h1>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">All Security Events</div>
                            </div>
                            <div class="card-content">
                                <table class="table">
                                    <thead>
                                        <tr>
                                            <th>Action</th>
                                            <th>Details</th>
                                            <th>User ID</th>
                                            <th>Timestamp</th>
                                            <th>IP Address</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${logs
                                          .map(
                                            (log) => `
                                            <tr>
                                                <td><span class="badge badge-info">${log.action}</span></td>
                                                <td>${log.details}</td>
                                                <td>${log.userId || "-"}</td>
                                                <td>${new Date(log.timestamp).toLocaleString()}</td>
                                                <td>${log.ipAddress}</td>
                                            </tr>
                                        `,
                                          )
                                          .join("")}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderAdminSettings() {
    const container = document.createElement("div")

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-users'); return false;">User Management</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('admin-security'); return false;">Security Logs</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('admin-settings'); return false;">Settings</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">Admin Settings</h1>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">Security Policies</div>
                            </div>
                            <div class="card-content">
                                <div class="form-group">
                                    <label class="form-label">
                                        <input type="checkbox" checked> Require 2FA for all users
                                    </label>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">
                                        <input type="checkbox" checked> Enable security logging
                                    </label>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">
                                        <input type="checkbox" checked> Enforce strong passwords
                                    </label>
                                </div>
                                <button class="btn btn-primary" style="margin-top: 16px;">Save Settings</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderUserDashboard() {
    const container = document.createElement("div")

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('user-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-security'); return false;">Security</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-profile'); return false;">Profile</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">Welcome, ${this.currentUser.email}</h1>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-label">Account Status</div>
                                <div class="stat-value" style="color: var(--success);">Active</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">2FA Status</div>
                                <div class="stat-value" style="color: ${this.currentUser.twoFAEnabled ? "var(--success)" : "var(--danger)"};">
                                    ${this.currentUser.twoFAEnabled ? "Enabled" : "Disabled"}
                                </div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">Account Created</div>
                                <div style="font-size: 14px; margin-top: 8px;">${new Date(this.currentUser.createdAt).toLocaleDateString()}</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-label">Last Login</div>
                                <div style="font-size: 14px; margin-top: 8px;">${this.currentUser.lastLogin ? new Date(this.currentUser.lastLogin).toLocaleString() : "This is your first login"}</div>
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">Quick Actions</div>
                            </div>
                            <div class="card-content">
                                <button class="btn btn-primary" onclick="app.goToPage('user-security')">Manage Security</button>
                                <button class="btn btn-secondary" onclick="app.goToPage('user-profile')">View Profile</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderUserSecurity() {
    const container = document.createElement("div")

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('user-security'); return false;">Security</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-profile'); return false;">Profile</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">Security Settings</h1>

                        <div class="card" style="margin-bottom: 24px;">
                            <div class="card-header">
                                <div class="card-title">Two-Factor Authentication</div>
                            </div>
                            <div class="card-content">
                                <p class="text-secondary" style="margin-bottom: 16px;">
                                    ${
                                      this.currentUser.twoFAEnabled
                                        ? "2FA is currently enabled on your account."
                                        : "2FA is not enabled. Enable it to add an extra layer of security."
                                    }
                                </p>
                                ${
                                  !this.currentUser.twoFAEnabled
                                    ? `<button class="btn btn-primary" onclick="app.goToPage('setup-2fa')">Enable 2FA</button>`
                                    : `<button class="btn btn-danger" onclick="app.disable2FA()">Disable 2FA</button>`
                                }
                            </div>
                        </div>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">Change Password</div>
                            </div>
                            <div class="card-content">
                                <div id="passwordAlert"></div>
                                <div class="form-group">
                                    <label class="form-label">Current Password</label>
                                    <input type="password" id="currentPassword" class="form-input" placeholder="••••••••">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">New Password</label>
                                    <input type="password" id="newPassword" class="form-input" placeholder="••••••••">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Confirm New Password</label>
                                    <input type="password" id="confirmPassword" class="form-input" placeholder="••••••••">
                                </div>
                                <button class="btn btn-primary" onclick="app.changePassword()">Change Password</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderUserProfile() {
    const container = document.createElement("div")

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="dashboard-layout">
                    <div class="sidebar">
                        <ul class="sidebar-menu">
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-dashboard'); return false;">Dashboard</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link" onclick="app.goToPage('user-security'); return false;">Security</a>
                            </li>
                            <li class="sidebar-item">
                                <a class="sidebar-link active" onclick="app.goToPage('user-profile'); return false;">Profile</a>
                            </li>
                        </ul>
                    </div>

                    <div class="dashboard-content">
                        <h1 style="margin-bottom: 24px;">User Profile</h1>

                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">Account Information</div>
                            </div>
                            <div class="card-content">
                                <div class="form-group">
                                    <label class="form-label">Email</label>
                                    <input type="email" class="form-input" value="${this.currentUser.email}" disabled>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Account Created</label>
                                    <input type="text" class="form-input" value="${new Date(this.currentUser.createdAt).toLocaleString()}" disabled>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Last Login</label>
                                    <input type="text" class="form-input" value="${this.currentUser.lastLogin ? new Date(this.currentUser.lastLogin).toLocaleString() : "Never"}" disabled>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">Account Status</label>
                                    <input type="text" class="form-input" value="${this.currentUser.status}" disabled>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  renderSetup2FA() {
    const container = document.createElement("div")
    const twoFAData = this.setup2FA()

    container.innerHTML = `
            <div class="navbar">
                <div class="navbar-content">
                    <div class="navbar-brand">🔐 Data Security System</div>
                    <div class="flex gap-4 items-center">
                        <span class="text-secondary">${this.currentUser.email}</span>
                        <button class="btn btn-secondary btn-small" onclick="app.handleLogout()">Logout</button>
                    </div>
                </div>
            </div>

            <div class="container">
                <div class="flex flex-col items-center justify-center" style="min-height: calc(100vh - 100px);">
                    <div class="card" style="max-width: 500px; width: 100%;">
                        <div class="card-header">
                            <div class="card-title">Setup Two-Factor Authentication</div>
                            <div class="card-description">Scan the QR code with your authenticator app</div>
                        </div>
                        <div class="card-content">
                            <div style="text-align: center; margin: 20px 0;">
                                <img src="${twoFAData.qrCode}" alt="2FA QR Code" style="max-width: 200px;">
                            </div>
                            <p class="text-secondary" style="text-align: center; margin-bottom: 16px;">
                                Or enter this code manually: <strong>${twoFAData.secret}</strong>
                            </p>
                            <div class="form-group">
                                <label class="form-label">Enter the 6-digit code from your authenticator</label>
                                <input type="text" id="setup2FACode" class="form-input" placeholder="000000" maxlength="6">
                            </div>
                            <button class="btn btn-primary" onclick="app.confirmSetup2FA()">Confirm & Enable 2FA</button>
                            <button class="btn btn-secondary" onclick="app.goToPage('user-security')">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        `
    return container
  }

  // Event Handlers
  handleLogin() {
    const email = document.getElementById("loginEmail").value
    const password = document.getElementById("loginPassword").value

    if (!email || !password) {
      this.showAlert("loginAlert", "Please fill in all fields", "error")
      return
    }

    const result = this.login(email, password)
    if (result.success) {
      if (result.requiresTwoFA) {
        this.render()
      } else {
        this.render()
      }
    } else {
      this.showAlert("loginAlert", result.message, "error")
    }
  }

  // Updated signup handler to collect role
  handleSignup() {
    const email = document.getElementById("signupEmail").value
    const password = document.getElementById("signupPassword").value
    const confirm = document.getElementById("signupConfirm").value
    const role = document.getElementById("signupRole").value // New

    if (!email || !password || !confirm || !role) {
      this.showAlert("signupAlert", "Please fill in all fields", "error")
      return
    }

    const result = this.signup(email, password, confirm, role) // Pass role
    if (result.success) {
      this.showAlert("signupAlert", result.message, "success")
      setTimeout(() => {
        this.goToPage("login")
      }, 1500)
    } else {
      this.showAlert("signupAlert", result.message, "error")
    }
  }

  handleVerify2FA() {
    const code = [1, 2, 3, 4, 5, 6].map((i) => document.getElementById(`otp${i}`).value).join("")

    if (code.length !== 6) {
      this.showAlert("twoFAAlert", "Please enter a 6-digit code", "error")
      return
    }

    const result = this.verify2FA(code)
    if (result.success) {
      this.render()
    } else {
      this.showAlert("twoFAAlert", result.message, "error")
    }
  }

  handleOTPInput(input, nextId) {
    if (input.value.length === 1 && nextId) {
      document.getElementById(nextId).focus()
    }
  }

  handleLogout() {
    this.logout()
    this.render()
  }

  goToPage(page) {
    this.currentPage = page
    this.render()
  }

  disableUser(userId) {
    this.disableUser(userId)
    this.render()
  }

  enableUser(userId) {
    this.enableUser(userId)
    this.render()
  }

  confirmSetup2FA() {
    const code = document.getElementById("setup2FACode").value
    if (!code) {
      alert("Please enter a code")
      return
    }

    const result = this.confirm2FA(code)
    if (result.success) {
      alert(result.message)
      this.goToPage("user-security")
    } else {
      alert(result.message)
    }
  }

  disable2FA() {
    if (confirm("Are you sure you want to disable 2FA?")) {
      const user = this.users.find((u) => u.id === this.currentUser.id)
      if (user) {
        user.twoFAEnabled = false
        user.twoFASecret = null
        this.currentUser.twoFAEnabled = false
        this.currentUser.twoFASecret = null
        this.saveUsers()
        localStorage.setItem("currentUser", JSON.stringify(this.currentUser))
        this.addSecurityLog("2FA_DISABLED", "2FA disabled for user", user.id)
        this.render()
      }
    }
  }

  changePassword() {
    const current = document.getElementById("currentPassword").value
    const newPass = document.getElementById("newPassword").value
    const confirm = document.getElementById("confirmPassword").value

    if (!current || !newPass || !confirm) {
      this.showAlert("passwordAlert", "Please fill in all fields", "error")
      return
    }

    if (newPass !== confirm) {
      this.showAlert("passwordAlert", "New passwords do not match", "error")
      return
    }

    if (this.hashPassword(current) !== this.currentUser.password) {
      this.showAlert("passwordAlert", "Current password is incorrect", "error")
      return
    }

    const user = this.users.find((u) => u.id === this.currentUser.id)
    if (user) {
      user.password = this.hashPassword(newPass)
      this.currentUser.password = this.hashPassword(newPass)
      this.saveUsers()
      localStorage.setItem("currentUser", JSON.stringify(this.currentUser))
      this.addSecurityLog("PASSWORD_CHANGED", "User changed password", user.id)
      this.showAlert("passwordAlert", "Password changed successfully", "success")
      document.getElementById("currentPassword").value = ""
      document.getElementById("newPassword").value = ""
      document.getElementById("confirmPassword").value = ""
    }
  }

  showAlert(elementId, message, type) {
    const element = document.getElementById(elementId)
    if (element) {
      element.innerHTML = `<div class="alert alert-${type}">${message}</div>`
    }
  }

  attachEventListeners() {
    // Add any global event listeners here
  }
}

// Initialize the app
const app = new SecuritySystem()