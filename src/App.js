import React from "react";
import {
  GoogleLogin,
  GoogleOAuthProvider,
} from "@react-oauth/google";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  Navigate,
} from "react-router-dom";

// ================= TOKEN HELPERS =================

const saveTokens = (data) => {
  const accessToken = data?.data?.accessToken;
  const refreshToken = data?.data?.refreshToken;

  if (accessToken) localStorage.setItem("token", accessToken);
  if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
};

const getToken = () => localStorage.getItem("token");
const getRefreshToken = () => localStorage.getItem("refreshToken");

// ================= REFRESH TOKEN =================

const refreshAccessToken = async () => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(
      "https://specifically-record-bears-modeling.trycloudflare.com/auth/refresh-tokens",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      }
    );

    const data = await res.json();

    const newAccessToken = data?.data?.accessToken;

    if (newAccessToken) {
      localStorage.setItem("token", newAccessToken);
      return newAccessToken;
    }

    return null;
  } catch (err) {
    console.log("Refresh token failed:", err);
    return null;
  }
};

// ================= AUTH FETCH WRAPPER =================

const authFetch = async (url, options = {}) => {
  let token = getToken();

  let res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  // if access token expired
  if (res.status === 401) {
    const newToken = await refreshAccessToken();

    if (!newToken) {
      localStorage.clear();
      window.location.href = "/";
      return res;
    }

    res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${newToken}`,
      },
    });
  }

  return res;
};

// ================= PROTECTED ROUTE =================

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/" replace />;
  return children;
}

// ================= LOGIN =================

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  const handleLogin = async () => {
    try {
      const res = await fetch(
        "https://specifically-record-bears-modeling.trycloudflare.com/auth/sign-in",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
        }
      );

      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Login failed");

      saveTokens(data);

      const token = data?.data?.accessToken;

      if (token) navigate("/dashboard");
    } catch (err) {
      alert("Login Error: " + err.message);
    }
  };

  return (
    <div style={styles.centerContainer}>
      <div style={styles.card}>
        <h1 style={styles.title}>Login</h1>

        <GoogleOAuthProvider clientId="60441282247-ig0fpe5mijrbejgsvo9jsn0a17vj306o.apps.googleusercontent.com">
          <GoogleLogin
            onSuccess={(response) => {
              fetch(
                "https://specifically-record-bears-modeling.trycloudflare.com/auth/google-authentication",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ token: response.credential }),
                }
              )
                .then((res) => res.json())
                .then((data) => {
                  saveTokens(data);

                  const token = data?.data?.accessToken;

                  if (token) navigate("/dashboard");
                })
                .catch((err) =>
                  alert("Login Error: " + err.message)
                );
            }}
          />
        </GoogleOAuthProvider>

        <hr style={{ margin: "20px 0" }} />

        <input
          style={styles.input}
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          style={styles.input}
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button style={styles.primaryBtn} onClick={handleLogin}>
          Sign In
        </button>
      </div>
    </div>
  );
}

// ================= DASHBOARD =================

function Dashboard() {
  const [posts, setPosts] = React.useState([]);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");

  React.useEffect(() => {
    getPosts();
  }, []);

  const getPosts = async () => {
    try {
      const res = await authFetch(
        "https://specifically-record-bears-modeling.trycloudflare.com/posts?page=1&limit=10",
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const result = await res.json();

      setPosts(result?.data?.data || []);
    } catch (err) {
      console.log(err);
      setPosts([]);
    }
  };

  const createPost = async () => {
    await authFetch(
      "https://specifically-record-bears-modeling.trycloudflare.com/posts",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          content,
          postType: "post",
          status: "draft",
          slug:
            title.toLowerCase().replace(/\s+/g, "-") +
            "-" +
            Date.now(),
        }),
      }
    );

    setTitle("");
    setContent("");
    getPosts();
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Dashboard</h1>

        <button
          style={styles.logoutBtn}
          onClick={() => {
            localStorage.clear();
            window.location.href = "/";
          }}
        >
          Logout
        </button>
      </div>

      <div style={styles.card}>
        <h2>Create Post</h2>

        <input
          style={styles.input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
        />

        <textarea
          style={styles.input}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Content"
        />

        <button style={styles.primaryBtn} onClick={createPost}>
          Add Post
        </button>
      </div>

      <div style={styles.card}>
        <h2>My Posts</h2>

        <button onClick={getPosts} style={styles.secondaryBtn}>
          Load Posts
        </button>

        {posts.map((p) => (
          <div key={p.id} style={styles.postItem}>
            <b>{p.title}</b>
            <p>{p.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ================= APP =================

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

// ================= STYLES =================

const styles = {
  page: { padding: 40 },

  centerContainer: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },

  card: {
    padding: 20,
    border: "1px solid #ddd",
    marginBottom: 20,
    width: 320,
  },

  input: {
    display: "block",
    width: "100%",
    marginBottom: 10,
    padding: 8,
  },

  primaryBtn: {
    background: "blue",
    color: "white",
    padding: 10,
    width: "100%",
  },

  secondaryBtn: {
    background: "#eee",
    padding: 10,
  },

  logoutBtn: {
    background: "red",
    color: "white",
  },

  postItem: {
    borderBottom: "1px solid #ddd",
    padding: 10,
  },

  title: { margin: 0 },
};