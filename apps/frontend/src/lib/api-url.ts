export const getApiUrl = (): string => {
  if (typeof window !== "undefined") {
    const { hostname, protocol, port } = window.location;

    // Explicit known tunnels / domain configurations
    if (hostname === "adnan5000.binarybards.online") {
      return "https://adnan5001.binarybards.online/api/v1";
    }
    if (hostname.endsWith(".binarybards.online")) {
      return `https://${hostname.replace(/5000/, "5001")}/api/v1`;
    }
    if (hostname === "10.10.26.177") {
      return `${protocol}//10.10.26.177:5001/api/v1`;
    }
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:5001/api/v1`;
    }
    if (port === "5000") {
      return `${protocol}//${hostname}:5001/api/v1`;
    }
    // If NEXT_PUBLIC_API_URL is configured and not pointing to localhost while browsing remotely
    if (
      process.env.NEXT_PUBLIC_API_URL &&
      !process.env.NEXT_PUBLIC_API_URL.includes("localhost") &&
      !process.env.NEXT_PUBLIC_API_URL.includes("127.0.0.1")
    ) {
      return process.env.NEXT_PUBLIC_API_URL;
    }
    if (protocol === "https:") {
      return `https://${hostname.replace(/5000/, "5001")}/api/v1`;
    }
  }

  if (
    process.env.NEXT_PUBLIC_API_URL &&
    !process.env.NEXT_PUBLIC_API_URL.includes("trycloudflare.com")
  ) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  return "http://localhost:5001/api/v1";
};

export const API_URL =
  typeof window !== "undefined"
    ? getApiUrl()
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api/v1";
