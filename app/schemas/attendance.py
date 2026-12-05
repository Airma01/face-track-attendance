"""
Pydantic schemas for Attendance Session and Attendance records (Stage 6).
"""

from datetime import date, time, datetime
from typing import Optional, List

from pydantic import BaseModel, ConfigDict, Field


class AttendanceSessionBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    course_name: Optional[str] = Field(None, max_length=150)
    department: Optional[str] = Field(None, max_length=100)
    session_date: date
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    notes: Optional[str] = None


class AttendanceSessionCreate(AttendanceSessionBase):
    pass


class AttendanceSessionUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    course_name: Optional[str] = Field(None, max_length=150)
    department: Optional[str] = Field(None, max_length=100)
    session_date: Optional[date] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    notes: Optional[str] = None


class AttendanceSessionStatusUpdate(BaseModel):
    status: str = Field(
        ...,
        pattern="^(scheduled|active|completed|cancelled)$",
        description="scheduled | active | completed | cancelled",
    )


class AttendanceSessionRead(AttendanceSessionBase):
    id: int
    status: str
    created_by: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    record_count: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class AttendanceSessionListResponse(BaseModel):
    items: List[AttendanceSessionRead]
    total: int
    skip: int
    limit: int


class AttendanceStudentInfo(BaseModel):
    id: int
    student_id: str
    first_name: str
    last_name: str
    department: str

    model_config = ConfigDict(from_attributes=True)


class AttendanceSessionBrief(BaseModel):
    id: int
    title: str
    session_date: date
    department: Optional[str] = None
    status: str

    model_config = ConfigDict(from_attributes=True)


class AttendanceRecordRead(BaseModel):
    id: int
    session_id: int
    student_id: int
    attendance_date: date
    check_in_time: Optional[datetime] = None
    status: str
    recognition_similarity: Optional[float] = None
    recognition_method: str
    created_at: datetime
    student: Optional[AttendanceStudentInfo] = None
    session: Optional[AttendanceSessionBrief] = None

    model_config = ConfigDict(from_attributes=True)


class AttendanceRecordListResponse(BaseModel):
    items: List[AttendanceRecordRead]
    total: int
    skip: int
    limit: int
    session: Optional[AttendanceSessionRead] = None


class AttendanceRecognizeResponse(BaseModel):
    recognized: bool
    attendance_recorded: bool
    duplicate: bool = False
    student: Optional[AttendanceStudentInfo] = None
    attendance: Optional[AttendanceRecordRead] = None
    similarity: Optional[float] = None
    message: str


class DetectedFace(BaseModel):
    bbox: List[float]
    det_score: float = 0.0


class FaceDetectionResponse(BaseModel):
    width: int
    height: int
    faces: List[DetectedFace]


class MultiAttendanceFaceResult(BaseModel):
    person_id: Optional[int] = None
    student_id: Optional[str] = None
    student_name: Optional[str] = None
    similarity_score: Optional[float] = None
    recognition_status: str
    bounding_box: List[float]
    det_score: float = 0.0
    attendance_recorded: bool = False
    duplicate: bool = False
    eligible: bool = True
    attendance: Optional[AttendanceRecordRead] = None
    message: str


class MultiAttendanceRecognizeResponse(BaseModel):
    width: int
    height: int
    detected_faces: int
    recognized_count: int
    unknown_count: int
    attendance_recorded_count: int
    duplicate_count: int
    faces: List[MultiAttendanceFaceResult]
    unknown_faces: List[MultiAttendanceFaceResult]


class SessionSummary(BaseModel):
    session_id: int
    title: str
    session_date: date
    department: Optional[str] = None
    status: str
    present_count: int
    total_eligible: Optional[int] = None
    attendance_percentage: Optional[float] = None


class AttendanceSummaryResponse(BaseModel):
    total_sessions: int
    active_sessions: int
    total_present_today: int
    total_students: int
    sessions: List[SessionSummary] = []