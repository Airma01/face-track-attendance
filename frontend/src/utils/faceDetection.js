import API from "../config/API";

export async function detectFaceFrame(blob, signal) {
  const formData = new FormData();
  formData.append("file", blob, "webcam-frame.jpg");
  const response = await API.post("/attendance/detect-face", formData, {
    signal,
    transformRequest: [
      (data, headers) => {
        if (data instanceof FormData) {
          delete headers["Content-Type"];
        }
        return data;
      },
    ],
  });
  return response.data;
}

export async function recognizeMultiAttendanceFrame(sessionId, blob, signal) {
  const formData = new FormData();
  formData.append("file", blob, "webcam-frame.jpg");
  const response = await API.post(
    `/attendance/recognize-multi/${sessionId}`,
    formData,
    {
      signal,
      transformRequest: [
        (data, headers) => {
          if (data instanceof FormData) {
            delete headers["Content-Type"];
          }
          return data;
        },
      ],
    }
  );
  return response.data;
}
