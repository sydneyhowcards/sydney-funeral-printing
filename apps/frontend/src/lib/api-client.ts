export const handleApiResponse = async (res: Response) => {
  const json = await res.json();
  if (
    json.message === "Session Expired" ||
    json.message === "jwt expired" ||
    (json.errorMessages && json.errorMessages.some((err: any) => err.message.toLowerCase().includes("session has expired")))
  ) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("sfp-access-token");
      localStorage.removeItem("sfp-refresh-token");

      if (window.location.pathname.startsWith('/admin')) {
        window.location.href = '/admin/login';
      } else {
        window.location.href = '/login';
      }
    }
    throw new Error("Session Expired");
  }
  return json;
};
