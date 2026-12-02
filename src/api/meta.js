import request from '@/utils/request'

/** 在岗医生（签约医生下拉） */
export function listDoctorsApi() {
  return request.get('/meta/doctors')
}

/** 启用病种（病种登记多选） */
export function listDiseasesApi() {
  return request.get('/meta/diseases')
}
